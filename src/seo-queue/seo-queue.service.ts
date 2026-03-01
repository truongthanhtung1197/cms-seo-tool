import { Inject, Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { SeoCampaign } from 'src/seo-campaign/entities/seo-campaign.entity';
import { SeoSession } from 'src/seo-session/entities/seo-session.entity';
import { Proxy } from 'src/proxy/entities/proxy.entity';
import { SeoJobData } from 'src/shared/interfaces/seo-job.interface';
import { SEO_QUEUE_TOKEN } from './seo-queue.provider';

@Injectable()
export class SeoQueueService {
  private readonly logger = new Logger(SeoQueueService.name);

  constructor(
    @Inject(SEO_QUEUE_TOKEN) private readonly queue: Queue,
  ) {}

  async pushCampaignJobs(
    campaign: SeoCampaign,
    sessions: SeoSession[],
    proxy: Proxy | null,
  ): Promise<void> {
    const proxyData = proxy
      ? {
          id: proxy.id,
          host: proxy.host,
          port: proxy.port,
          protocol: proxy.protocol,
          username: proxy.username || undefined,
          password: proxy.password || undefined,
        }
      : undefined;

    const jobs = sessions.map((session) => ({
      name: 'seo-session',
      data: {
        sessionId: session.id,
        campaignId: campaign.id,
        keyword: campaign.keyword,
        domain: campaign.domain,
        trafficType: campaign.trafficType,
        referrerSource: campaign.referrerSource,
        internalClicks: campaign.internalClicks,
        timeOnLanding: campaign.timeOnLanding,
        timeOnSubpage: campaign.timeOnSubpage,
        deviceType: campaign.deviceType,
        proxy: proxyData,
      } as SeoJobData,
    }));

    await this.queue.addBulk(jobs);
    this.logger.log(
      `Pushed ${jobs.length} jobs for campaign ${campaign.id}`,
    );
  }

  async removeJobsBySessionIds(sessionIds: number[]): Promise<number> {
    let removed = 0;
    const waiting = await this.queue.getWaiting();
    for (const job of waiting) {
      if (sessionIds.includes(job.data?.sessionId)) {
        await job.remove();
        removed++;
      }
    }
    this.logger.log(`Removed ${removed} jobs from queue`);
    return removed;
  }

  async getQueueStats() {
    return this.queue.getJobCounts();
  }
}
