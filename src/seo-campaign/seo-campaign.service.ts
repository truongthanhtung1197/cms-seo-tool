import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Tool } from 'src/tool/entities/tool.entity';
import { ToolPricing } from 'src/tool-pricing/entities/tool-pricing.entity';
import { SeoSession } from 'src/seo-session/entities/seo-session.entity';
import { Wallet } from 'src/wallet/entities/wallet.entity';
import { WalletTransaction } from 'src/wallet/entities/wallet-transaction.entity';
import {
  WALLET_REFERENCE_TYPE,
  WALLET_TRANSACTION_TYPE,
} from 'src/shared/constants/wallet.constant';
import {
  SEO_CAMPAIGN_STATUS,
  SEO_SESSION_STATUS,
  SEO_TRAFFIC_TYPE,
} from 'src/shared/constants/seo.constant';
import { AbstractTransactionService } from 'src/shared/services/abstract-transaction.service';
import { DataSource, Repository } from 'typeorm';
import { CreateSeoCampaignDto } from './dto/create-seo-campaign.dto';
import { GetSeoCampaignsDto } from './dto/get-seo-campaigns.dto';
import { SeoCampaign } from './entities/seo-campaign.entity';

@Injectable()
export class SeoCampaignService extends AbstractTransactionService {
  private readonly logger = new Logger(SeoCampaignService.name);

  constructor(
    @InjectDataSource() dataSource: DataSource,
    @InjectRepository(SeoCampaign)
    private readonly campaignRepo: Repository<SeoCampaign>,
    @InjectRepository(SeoSession)
    private readonly sessionRepo: Repository<SeoSession>,
    @InjectRepository(Tool)
    private readonly toolRepo: Repository<Tool>,
    @InjectRepository(ToolPricing)
    private readonly pricingRepo: Repository<ToolPricing>,
    @InjectRepository(Wallet)
    private readonly walletRepo: Repository<Wallet>,
  ) {
    super(dataSource);
  }

  async createCampaign(
    userId: number,
    dto: CreateSeoCampaignDto,
  ): Promise<{ campaign: SeoCampaign; sessions: SeoSession[] }> {
    // Validate: GOOGLE_SEARCH requires keyword
    if (dto.trafficType === SEO_TRAFFIC_TYPE.GOOGLE_SEARCH && !dto.keyword) {
      throw new BadRequestException(
        'Keyword is required for GOOGLE_SEARCH traffic type',
      );
    }

    // Get tool
    const tool = await this.toolRepo.findOne({
      where: { slug: 'seo-traffic', isActive: true },
    });
    if (!tool) throw new BadRequestException('SEO Traffic tool not found or inactive');

    // Get pricing
    const pricing = await this.pricingRepo.findOne({
      where: { toolId: tool.id, variant: dto.trafficType, isActive: true },
    });
    if (!pricing) {
      throw new BadRequestException(
        `Pricing not found for variant ${dto.trafficType}`,
      );
    }

    // Calculate cost (round to 2 decimals to avoid floating-point drift)
    const costPerSession = Math.round(
      (Number(pricing.basePrice) + dto.internalClicks * Number(pricing.unitPrice)) * 100,
    ) / 100;
    const totalCost = Math.round(dto.totalSessions * costPerSession * 100) / 100;

    // Execute in transaction: wallet deduct + campaign create + sessions create
    const result = await this.executeInTransaction(async (_qr, manager) => {
      // Pessimistic lock wallet
      const wallet = await manager.findOne(Wallet, {
        where: { userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!wallet) throw new BadRequestException('Wallet not found');

      const balance = Number(wallet.balance);
      if (balance < totalCost) {
        throw new BadRequestException(
          `Insufficient balance. Required: ${totalCost}, Available: ${balance}`,
        );
      }

      // Deduct wallet
      const balanceBefore = balance;
      wallet.balance = balanceBefore - totalCost;
      await manager.save(wallet);

      // Create campaign
      const campaign = manager.create(SeoCampaign, {
        userId,
        toolId: tool.id,
        keyword: dto.keyword || null,
        domain: dto.domain,
        trafficType: dto.trafficType,
        referrerSource: dto.referrerSource || null,
        totalSessions: dto.totalSessions,
        internalClicks: dto.internalClicks,
        timeOnLanding: dto.timeOnLanding || 10,
        timeOnSubpage: dto.timeOnSubpage || 10,
        deviceType: dto.deviceType || 'DESKTOP',
        status: SEO_CAMPAIGN_STATUS.RUNNING,
        totalCost,
      });
      const savedCampaign = await manager.save(campaign);

      // Create wallet transaction
      const txn = manager.create(WalletTransaction, {
        walletId: wallet.id,
        type: WALLET_TRANSACTION_TYPE.CAMPAIGN_CHARGE,
        amount: totalCost,
        balanceBefore,
        balanceAfter: Number(wallet.balance),
        referenceType: WALLET_REFERENCE_TYPE.SEO_CAMPAIGN,
        referenceId: savedCampaign.id,
        description: `SEO campaign charge: ${dto.trafficType} - ${dto.domain}`,
      });
      await manager.save(txn);

      // Create N session records (chunked to avoid MySQL packet limits)
      const BATCH_SIZE = 500;
      const sessions: SeoSession[] = [];
      for (let i = 0; i < dto.totalSessions; i++) {
        sessions.push(
          manager.create(SeoSession, {
            campaignId: savedCampaign.id,
            status: SEO_SESSION_STATUS.QUEUED,
            cost: costPerSession,
          }),
        );
      }
      const savedSessions: SeoSession[] = [];
      for (let i = 0; i < sessions.length; i += BATCH_SIZE) {
        const batch = await manager.save(sessions.slice(i, i + BATCH_SIZE));
        savedSessions.push(...batch);
      }

      return { campaign: savedCampaign, sessions: savedSessions };
    });

    return result;
  }

  async findAll(userId: number | null, query: GetSeoCampaignsDto) {
    const { page = 1, limit = 10, status, trafficType, sortOrder = 'DESC' } = query;
    const qb = this.campaignRepo.createQueryBuilder('c');

    if (userId) qb.andWhere('c.user_id = :userId', { userId });
    if (status) qb.andWhere('c.status = :status', { status });
    if (trafficType) qb.andWhere('c.traffic_type = :trafficType', { trafficType });

    qb.orderBy('c.createdAt', sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async findById(id: number): Promise<SeoCampaign> {
    const campaign = await this.campaignRepo.findOne({ where: { id } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  async findByIdWithSummary(id: number) {
    const campaign = await this.findById(id);

    // Get session counts by status
    const counts = await this.sessionRepo
      .createQueryBuilder('s')
      .select('s.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('s.campaign_id = :id', { id })
      .groupBy('s.status')
      .getRawMany();

    return { ...campaign, sessionCounts: counts };
  }

  async pauseCampaign(id: number): Promise<SeoCampaign> {
    const campaign = await this.findById(id);
    if (campaign.status !== SEO_CAMPAIGN_STATUS.RUNNING) {
      throw new BadRequestException('Can only pause RUNNING campaigns');
    }
    campaign.status = SEO_CAMPAIGN_STATUS.PAUSED;
    return this.campaignRepo.save(campaign);
  }

  async resumeCampaign(id: number): Promise<SeoCampaign> {
    const campaign = await this.findById(id);
    if (campaign.status !== SEO_CAMPAIGN_STATUS.PAUSED) {
      throw new BadRequestException('Can only resume PAUSED campaigns');
    }
    campaign.status = SEO_CAMPAIGN_STATUS.RUNNING;
    return this.campaignRepo.save(campaign);
  }

  async cancelCampaign(id: number): Promise<SeoCampaign> {
    const campaign = await this.findById(id);
    if (
      campaign.status !== SEO_CAMPAIGN_STATUS.RUNNING &&
      campaign.status !== SEO_CAMPAIGN_STATUS.PAUSED
    ) {
      throw new BadRequestException('Can only cancel RUNNING or PAUSED campaigns');
    }

    return this.executeInTransaction(async (_qr, manager) => {
      // Get QUEUED sessions and refund
      const queuedSessions = await manager.find(SeoSession, {
        where: { campaignId: id, status: SEO_SESSION_STATUS.QUEUED },
      });

      if (queuedSessions.length > 0) {
        const refundTotal = queuedSessions.reduce(
          (sum, s) => sum + Number(s.cost),
          0,
        );

        // Pessimistic lock wallet
        const wallet = await manager.findOne(Wallet, {
          where: { userId: campaign.userId },
          lock: { mode: 'pessimistic_write' },
        });

        if (wallet && refundTotal > 0) {
          const balanceBefore = Number(wallet.balance);
          wallet.balance = balanceBefore + refundTotal;
          await manager.save(wallet);

          // Create refund transaction
          const txn = manager.create(WalletTransaction, {
            walletId: wallet.id,
            type: WALLET_TRANSACTION_TYPE.CAMPAIGN_REFUND,
            amount: refundTotal,
            balanceBefore,
            balanceAfter: Number(wallet.balance),
            referenceType: WALLET_REFERENCE_TYPE.SEO_CAMPAIGN,
            referenceId: id,
            description: `SEO campaign cancel refund: ${queuedSessions.length} sessions`,
          });
          await manager.save(txn);
        }

        // Mark QUEUED sessions as FAILED
        await manager.update(
          SeoSession,
          { campaignId: id, status: SEO_SESSION_STATUS.QUEUED },
          {
            status: SEO_SESSION_STATUS.FAILED,
            errorMessage: 'Campaign cancelled',
            endTime: new Date(),
          },
        );
      }

      // Update campaign
      const c = await manager.findOne(SeoCampaign, { where: { id } });
      if (!c) throw new NotFoundException('Campaign not found');
      c.status = SEO_CAMPAIGN_STATUS.CANCELLED;
      c.failedSessions = c.failedSessions + queuedSessions.length;
      return manager.save(c);
    });
  }

  async incrementCompleted(campaignId: number): Promise<void> {
    await this.campaignRepo.increment(
      { id: campaignId },
      'completedSessions',
      1,
    );
  }

  async incrementFailed(campaignId: number): Promise<void> {
    await this.campaignRepo.increment(
      { id: campaignId },
      'failedSessions',
      1,
    );
  }

  async markCompleted(campaignId: number): Promise<void> {
    await this.campaignRepo.update(campaignId, {
      status: SEO_CAMPAIGN_STATUS.COMPLETED,
    });
  }

  async markCompletedIfDone(campaignId: number): Promise<boolean> {
    const result = await this.campaignRepo
      .createQueryBuilder()
      .update(SeoCampaign)
      .set({ status: SEO_CAMPAIGN_STATUS.COMPLETED })
      .where('id = :id', { id: campaignId })
      .andWhere('status = :status', { status: SEO_CAMPAIGN_STATUS.RUNNING })
      .andWhere('completed_sessions + failed_sessions >= total_sessions')
      .execute();
    return (result.affected ?? 0) > 0;
  }

  async reconcileStuckCampaigns(): Promise<number> {
    const stuck = await this.campaignRepo
      .createQueryBuilder('c')
      .where('c.status = :status', { status: SEO_CAMPAIGN_STATUS.RUNNING })
      .andWhere('c.completed_sessions + c.failed_sessions >= c.total_sessions')
      .getMany();

    for (const campaign of stuck) {
      campaign.status = SEO_CAMPAIGN_STATUS.COMPLETED;
      await this.campaignRepo.save(campaign);
    }

    return stuck.length;
  }

  async refundSession(
    userId: number,
    sessionId: number,
    amount: number,
  ): Promise<void> {
    await this.executeInTransaction(async (_qr, manager) => {
      // Idempotency check
      const existing = await manager.findOne(WalletTransaction, {
        where: {
          referenceType: WALLET_REFERENCE_TYPE.SEO_SESSION,
          referenceId: sessionId,
          type: WALLET_TRANSACTION_TYPE.CAMPAIGN_REFUND,
        },
      });
      if (existing) return;

      const wallet = await manager.findOne(Wallet, {
        where: { userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!wallet) return;

      const balanceBefore = Number(wallet.balance);
      wallet.balance = balanceBefore + amount;
      await manager.save(wallet);

      const txn = manager.create(WalletTransaction, {
        walletId: wallet.id,
        type: WALLET_TRANSACTION_TYPE.CAMPAIGN_REFUND,
        amount,
        balanceBefore,
        balanceAfter: Number(wallet.balance),
        referenceType: WALLET_REFERENCE_TYPE.SEO_SESSION,
        referenceId: sessionId,
        description: `SEO session refund #${sessionId}`,
      });
      await manager.save(txn);
    });
  }
}
