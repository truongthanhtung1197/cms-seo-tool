import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from 'src/auth/auth.module';
import { Tool } from 'src/tool/entities/tool.entity';
import { ToolPricing } from 'src/tool-pricing/entities/tool-pricing.entity';
import { SeoSession } from 'src/seo-session/entities/seo-session.entity';
import { SeoSessionModule } from 'src/seo-session/seo-session.module';
import { SeoQueueModule } from 'src/seo-queue/seo-queue.module';
import { ProxyModule } from 'src/proxy/proxy.module';
import { Wallet } from 'src/wallet/entities/wallet.entity';
import { WalletTransaction } from 'src/wallet/entities/wallet-transaction.entity';
import { SeoCampaign } from './entities/seo-campaign.entity';
import { SeoCampaignReconcileCron } from './seo-campaign-reconcile.cron';
import { SeoCampaignController } from './seo-campaign.controller';
import { SeoCampaignService } from './seo-campaign.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SeoCampaign,
      SeoSession,
      Tool,
      ToolPricing,
      Wallet,
      WalletTransaction,
    ]),
    SeoSessionModule,
    forwardRef(() => SeoQueueModule),
    ProxyModule,
    AuthModule,
  ],
  controllers: [SeoCampaignController],
  providers: [SeoCampaignService, SeoCampaignReconcileCron],
  exports: [SeoCampaignService],
})
export class SeoCampaignModule {}
