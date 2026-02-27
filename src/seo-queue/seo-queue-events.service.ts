import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Job, Queue, QueueEvents } from 'bullmq';
import { SeoCampaignService } from 'src/seo-campaign/seo-campaign.service';
import { SeoSessionService } from 'src/seo-session/seo-session.service';
import {
  SeoJobData,
  SeoJobResult,
  SEO_QUEUE_NAME,
} from 'src/shared/interfaces/seo-job.interface';
import {
  SEO_QUEUE_EVENTS_TOKEN,
  SEO_QUEUE_TOKEN,
} from './seo-queue.provider';

@Injectable()
export class SeoQueueEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SeoQueueEventsService.name);

  constructor(
    @Inject(SEO_QUEUE_EVENTS_TOKEN)
    private readonly queueEvents: QueueEvents,
    @Inject(SEO_QUEUE_TOKEN)
    private readonly queue: Queue,
    private readonly sessionService: SeoSessionService,
    private readonly campaignService: SeoCampaignService,
  ) {}

  onModuleInit() {
    this.queueEvents.on('completed', async ({ jobId, returnvalue }) => {
      try {
        const result: SeoJobResult = JSON.parse(returnvalue);
        await this.handleCompleted(result);
      } catch (err) {
        this.logger.error(
          `Failed to handle completed job ${jobId}: ${(err as Error).message}`,
        );
      }
    });

    this.queueEvents.on('failed', async ({ jobId, failedReason }) => {
      try {
        await this.handleFailed(jobId, failedReason);
      } catch (err) {
        this.logger.error(
          `Failed to handle failed job ${jobId}: ${(err as Error).message}`,
        );
      }
    });

    this.logger.log('SeoQueueEventsService listening for queue events');
  }

  async onModuleDestroy() {
    await this.queueEvents.close();
  }

  private async handleCompleted(result: SeoJobResult): Promise<void> {
    // Update session record
    await this.sessionService.markCompleted(result.sessionId, result);

    // Increment campaign completed counter
    await this.campaignService.incrementCompleted(result.campaignId);

    // Check campaign completion
    await this.checkCampaignCompletion(result.campaignId);

    this.logger.log(
      `Session ${result.sessionId} completed (campaign ${result.campaignId})`,
    );
  }

  private async handleFailed(
    jobId: string,
    failedReason: string,
  ): Promise<void> {
    // Retrieve job data to get sessionId
    const job = await Job.fromId(this.queue, jobId);
    if (!job) {
      this.logger.warn(`Job ${jobId} not found in queue`);
      return;
    }
    const data = job.data as SeoJobData;

    // Mark session as FAILED
    const session = await this.sessionService.markFailed(
      data.sessionId,
      failedReason,
    );
    if (!session) return;

    // Refund session cost to wallet
    // Get campaign to find userId
    const campaign = await this.campaignService.findById(data.campaignId);
    await this.campaignService.refundSession(
      campaign.userId,
      data.sessionId,
      Number(session.cost),
    );

    // Increment failed counter
    await this.campaignService.incrementFailed(data.campaignId);

    // Check campaign completion
    await this.checkCampaignCompletion(data.campaignId);

    this.logger.log(
      `Session ${data.sessionId} failed (campaign ${data.campaignId}): ${failedReason}`,
    );
  }

  private async checkCampaignCompletion(campaignId: number): Promise<void> {
    const marked = await this.campaignService.markCompletedIfDone(campaignId);
    if (marked) {
      this.logger.log(`Campaign ${campaignId} marked COMPLETED`);
    }
  }
}
