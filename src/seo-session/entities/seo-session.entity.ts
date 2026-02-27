import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { SeoCampaign } from 'src/seo-campaign/entities/seo-campaign.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('seo_sessions')
export class SeoSession extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'campaign_id', type: 'bigint' })
  campaignId: number;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'worker_id', type: 'bigint', nullable: true })
  workerId: number | null;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'proxy_id', type: 'bigint', nullable: true })
  proxyId: number | null;

  @ApiProperty({ example: 'QUEUED' })
  @Expose()
  @Column({ name: 'status', type: 'varchar', length: 20, default: 'QUEUED' })
  status: string;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'start_time', type: 'datetime', nullable: true })
  startTime: Date | null;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'end_time', type: 'datetime', nullable: true })
  endTime: Date | null;

  @ApiPropertyOptional({ example: 30 })
  @Expose()
  @Column({ name: 'total_duration', type: 'int', nullable: true })
  totalDuration: number | null;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'device_ua', type: 'varchar', length: 500, nullable: true })
  deviceUa: string | null;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'browser_version', type: 'varchar', length: 50, nullable: true })
  browserVersion: string | null;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'ip_used', type: 'varchar', length: 45, nullable: true })
  ipUsed: string | null;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'google_page_found', type: 'int', nullable: true })
  googlePageFound: number | null;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'google_position_found', type: 'int', nullable: true })
  googlePositionFound: number | null;

  @ApiProperty({ example: false })
  @Expose()
  @Column({ name: 'fallback_to_direct', type: 'tinyint', default: 0 })
  fallbackToDirect: boolean;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'referrer_used', type: 'varchar', length: 255, nullable: true })
  referrerUsed: string | null;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({ name: 'pages_visited', type: 'int', default: 0 })
  pagesVisited: number;

  @ApiPropertyOptional()
  @Expose()
  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @ApiProperty({ example: 350 })
  @Expose()
  @Column({
    name: 'cost',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  @Type(() => Number)
  cost: number;

  // Relations
  @ManyToOne(() => SeoCampaign, (c) => c.sessions)
  @JoinColumn({ name: 'campaign_id' })
  campaign: SeoCampaign;
}
