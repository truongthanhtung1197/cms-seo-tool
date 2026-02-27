import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { Worker, Job } from 'bullmq';
import { BrowserFactoryService, ProxyConfig } from '../browser/browser-factory.service';
import { OnPageBehaviorService } from '../browser/on-page-behavior.service';
import { generateFingerprint } from '../utils/fingerprint-generator';
import { runGoogleSearchFlow } from '../flows/google-search.flow';
import { runDirectFlow } from '../flows/direct.flow';
import { runSocialReferFlow } from '../flows/social-refer.flow';
import { SeoJobData, SeoJobResult, SEO_QUEUE_NAME } from '../interfaces/seo-job.interface';

@Injectable()
export class WorkerProcessorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerProcessorService.name);
  private worker: Worker;

  constructor(
    private readonly browserFactory: BrowserFactoryService,
    private readonly behavior: OnPageBehaviorService,
  ) {}

  onModuleInit() {
    const concurrency = parseInt(process.env.WORKER_CONCURRENCY || '3');

    this.worker = new Worker(
      SEO_QUEUE_NAME,
      async (job: Job<SeoJobData>) => this.processJob(job),
      {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379'),
          password: process.env.REDIS_PASSWORD || undefined,
        },
        concurrency,
        lockDuration: 300000, // 5 min — browser sessions take time
        maxStalledCount: 2,
      },
    );

    this.worker.on('error', (err) => {
      this.logger.error(`Worker error: ${err.message}`);
    });

    this.logger.log(`BullMQ Worker started with concurrency: ${concurrency}`);
  }

  async onModuleDestroy() {
    this.logger.log('Graceful shutdown: closing worker...');
    await this.worker.close();
    this.logger.log('Worker closed');
  }

  private async processJob(job: Job<SeoJobData>): Promise<SeoJobResult> {
    const data = job.data;
    this.logger.log(
      `Processing session ${data.sessionId} (campaign ${data.campaignId}) — ${data.trafficType}`,
    );

    const startTime = new Date();
    const fingerprint = generateFingerprint(data.deviceType);

    // Build proxy config — credentials come from env, not job data
    let proxyConfig: ProxyConfig | undefined;
    if (data.proxy) {
      proxyConfig = {
        protocol: data.proxy.protocol,
        host: data.proxy.host,
        port: data.proxy.port,
        username: process.env.PROXY_USERNAME || undefined,
        password: process.env.PROXY_PASSWORD || undefined,
      };
    }

    const session = await this.browserFactory.createBrowser({
      fingerprint,
      proxy: proxyConfig,
      headless: true,
    });

    const flowConfig = {
      url: data.domain.startsWith('http') ? data.domain : `https://${data.domain}`,
      keyword: data.keyword || undefined,
      dwellSeconds: data.timeOnLanding,
      internalLinksCount: data.internalClicks,
      subpageDwellSeconds: data.timeOnSubpage,
    };

    try {
      let result;
      switch (data.trafficType) {
        case 'GOOGLE_SEARCH':
          result = await runGoogleSearchFlow(session, flowConfig, this.behavior);
          break;
        case 'SOCIAL_REFER':
          result = await runSocialReferFlow(
            session, flowConfig, this.behavior, data.referrerSource || undefined,
          );
          break;
        case 'DIRECT':
        default:
          result = await runDirectFlow(session, flowConfig, this.behavior);
          break;
      }

      const endTime = new Date();

      if (!result.success) {
        throw new Error(result.error || 'Flow returned unsuccessful');
      }

      return {
        sessionId: data.sessionId,
        campaignId: data.campaignId,
        success: true,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        totalDuration: Math.round(result.durationMs / 1000),
        deviceUa: session.fingerprint.ua,
        browserVersion: this.extractChromeVersion(session.fingerprint.ua),
        ipUsed: proxyConfig ? `${proxyConfig.host}:${proxyConfig.port}` : 'vps-direct',
        googlePageFound: result.googlePageFound ?? null,
        googlePositionFound: result.googlePositionFound ?? null,
        fallbackToDirect: result.fallbackToDirect ?? false,
        referrerUsed: result.referrerUsed ?? null,
        pagesVisited: result.pagesVisited,
        errorMessage: null,
      };
    } catch (err) {
      this.logger.error(`Session ${data.sessionId} failed: ${(err as Error).message}`);
      // Throw so BullMQ triggers retry with new attempt
      throw err;
    } finally {
      await this.browserFactory.closeBrowser(session);
    }
  }

  private extractChromeVersion(ua: string): string {
    const match = ua.match(/Chrome\/([\d.]+)/);
    return match ? match[1] : 'unknown';
  }
}
