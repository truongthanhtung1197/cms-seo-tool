import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SeoCampaignService } from './seo-campaign.service';

@Injectable()
export class SeoCampaignReconcileCron {
  private readonly logger = new Logger(SeoCampaignReconcileCron.name);
  private isRunning = false;

  constructor(private readonly campaignService: SeoCampaignService) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcile() {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      const fixed = await this.campaignService.reconcileStuckCampaigns();
      if (fixed > 0) {
        this.logger.log(`Reconciled ${fixed} stuck campaigns`);
      }
    } catch (err) {
      this.logger.error(`Reconciliation failed: ${(err as Error).message}`);
    } finally {
      this.isRunning = false;
    }
  }
}
