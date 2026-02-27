import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SEO_SESSION_STATUS } from 'src/shared/constants/seo.constant';
import { SeoJobResult } from 'src/shared/interfaces/seo-job.interface';
import { GetSeoSessionsDto } from './dto/get-seo-sessions.dto';
import { SeoSession } from './entities/seo-session.entity';

@Injectable()
export class SeoSessionService {
  constructor(
    @InjectRepository(SeoSession)
    private readonly sessionRepo: Repository<SeoSession>,
  ) {}

  async findByCampaignId(campaignId: number, query: GetSeoSessionsDto) {
    const { page = 1, limit = 10, status, sortOrder = 'DESC' } = query;
    const qb = this.sessionRepo
      .createQueryBuilder('s')
      .where('s.campaign_id = :campaignId', { campaignId });

    if (status) qb.andWhere('s.status = :status', { status });

    qb.orderBy('s.createdAt', sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async markCompleted(sessionId: number, result: SeoJobResult): Promise<void> {
    await this.sessionRepo.update(sessionId, {
      status: SEO_SESSION_STATUS.COMPLETED,
      startTime: new Date(result.startTime),
      endTime: new Date(result.endTime),
      totalDuration: result.totalDuration,
      deviceUa: result.deviceUa,
      browserVersion: result.browserVersion,
      ipUsed: result.ipUsed,
      googlePageFound: result.googlePageFound,
      googlePositionFound: result.googlePositionFound,
      fallbackToDirect: result.fallbackToDirect,
      referrerUsed: result.referrerUsed,
      pagesVisited: result.pagesVisited,
    });
  }

  async markFailed(
    sessionId: number,
    errorMessage: string,
  ): Promise<SeoSession | null> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId },
    });
    if (!session) return null;

    session.status = SEO_SESSION_STATUS.FAILED;
    session.errorMessage = errorMessage;
    session.endTime = new Date();
    return this.sessionRepo.save(session);
  }

  async getQueuedSessionIdsByCampaign(campaignId: number): Promise<number[]> {
    const sessions = await this.sessionRepo.find({
      where: { campaignId, status: SEO_SESSION_STATUS.QUEUED },
      select: ['id'],
    });
    return sessions.map((s) => s.id);
  }

  async markSessionsFailedByCampaign(
    campaignId: number,
    errorMessage: string,
  ): Promise<number> {
    const result = await this.sessionRepo.update(
      { campaignId, status: SEO_SESSION_STATUS.QUEUED },
      { status: SEO_SESSION_STATUS.FAILED, errorMessage, endTime: new Date() },
    );
    return result.affected || 0;
  }

  async findById(id: number): Promise<SeoSession | null> {
    return this.sessionRepo.findOne({ where: { id } });
  }
}
