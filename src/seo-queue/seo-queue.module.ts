import { Module, forwardRef } from '@nestjs/common';
import { SeoCampaignModule } from 'src/seo-campaign/seo-campaign.module';
import { SeoSessionModule } from 'src/seo-session/seo-session.module';
import { SeoQueueEventsService } from './seo-queue-events.service';
import { SeoQueueTestController } from './seo-queue-test.controller';
import { seoQueueProviders } from './seo-queue.provider';
import { SeoQueueService } from './seo-queue.service';

@Module({
  imports: [
    forwardRef(() => SeoCampaignModule),
    SeoSessionModule,
  ],
  controllers: [SeoQueueTestController],
  providers: [...seoQueueProviders, SeoQueueService, SeoQueueEventsService],
  exports: [SeoQueueService],
})
export class SeoQueueModule {}
