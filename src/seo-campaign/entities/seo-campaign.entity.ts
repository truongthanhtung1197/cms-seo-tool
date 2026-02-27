import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Tool } from 'src/tool/entities/tool.entity';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { SeoSession } from 'src/seo-session/entities/seo-session.entity';

@Entity('seo_campaigns')
export class SeoCampaign extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'tool_id', type: 'bigint' })
  toolId: number;

  @ApiPropertyOptional({ example: 'seo tool' })
  @Expose()
  @Column({ name: 'keyword', type: 'varchar', length: 500, nullable: true })
  keyword: string | null;

  @ApiProperty({ example: 'example.com' })
  @Expose()
  @Column({ name: 'domain', type: 'varchar', length: 500 })
  domain: string;

  @ApiProperty({ example: 'DIRECT' })
  @Expose()
  @Column({ name: 'traffic_type', type: 'varchar', length: 20 })
  trafficType: string;

  @ApiPropertyOptional({ example: 'facebook.com' })
  @Expose()
  @Column({
    name: 'referrer_source',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  referrerSource: string | null;

  @ApiProperty({ example: 100 })
  @Expose()
  @Column({ name: 'total_sessions', type: 'int' })
  totalSessions: number;

  @ApiProperty({ example: 2 })
  @Expose()
  @Column({ name: 'internal_clicks', type: 'int', default: 0 })
  internalClicks: number;

  @ApiProperty({ example: 10 })
  @Expose()
  @Column({ name: 'time_on_landing', type: 'int', default: 10 })
  timeOnLanding: number;

  @ApiProperty({ example: 10 })
  @Expose()
  @Column({ name: 'time_on_subpage', type: 'int', default: 10 })
  timeOnSubpage: number;

  @ApiProperty({ example: 'DESKTOP' })
  @Expose()
  @Column({ name: 'device_type', type: 'varchar', length: 10, default: 'DESKTOP' })
  deviceType: string;

  @ApiProperty({ example: 'RUNNING' })
  @Expose()
  @Column({ name: 'status', type: 'varchar', length: 20, default: 'PENDING' })
  status: string;

  @ApiProperty({ example: 50000 })
  @Expose()
  @Column({
    name: 'total_cost',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  @Type(() => Number)
  totalCost: number;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({ name: 'completed_sessions', type: 'int', default: 0 })
  completedSessions: number;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({ name: 'failed_sessions', type: 'int', default: 0 })
  failedSessions: number;

  // Relations
  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Tool)
  @JoinColumn({ name: 'tool_id' })
  tool: Tool;

  @OneToMany(() => SeoSession, (s) => s.campaign)
  sessions: SeoSession[];
}
