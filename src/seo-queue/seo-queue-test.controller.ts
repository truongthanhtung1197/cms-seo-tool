import { Body, Controller, Inject, Post } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Queue } from 'bullmq';
import { SeoJobData, SEO_QUEUE_NAME } from 'src/shared/interfaces/seo-job.interface';
import { SEO_QUEUE_TOKEN } from './seo-queue.provider';

class TestJobDto {
  @ApiProperty({ example: 'https://example.com' })
  @IsString()
  domain: string;

  @ApiProperty({ enum: ['GOOGLE_SEARCH', 'DIRECT', 'SOCIAL_REFER'], example: 'DIRECT' })
  @IsEnum(['GOOGLE_SEARCH', 'DIRECT', 'SOCIAL_REFER'])
  trafficType: string;

  @ApiPropertyOptional({ example: 'seo tool' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ example: 'facebook.com' })
  @IsOptional()
  @IsString()
  referrerSource?: string;

  @ApiPropertyOptional({ example: 2, default: 2 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  internalClicks?: number;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @IsInt()
  @Min(3)
  timeOnLanding?: number;

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @IsInt()
  @Min(3)
  timeOnSubpage?: number;

  @ApiPropertyOptional({ enum: ['DESKTOP', 'MOBILE'], default: 'DESKTOP' })
  @IsOptional()
  @IsEnum(['DESKTOP', 'MOBILE'])
  deviceType?: string;
}

@ApiTags('SEO Queue Test')
@Controller('test/seo-queue')
export class SeoQueueTestController {
  constructor(
    @Inject(SEO_QUEUE_TOKEN) private readonly queue: Queue,
  ) {}

  @Post('push-job')
  @ApiOperation({
    summary: 'Push a single test job to BullMQ (no auth, no DB)',
    description: 'Dev/test only. Pushes 1 job to the queue so the worker can pick it up.',
  })
  async pushTestJob(@Body() dto: TestJobDto) {
    const data: SeoJobData = {
      sessionId: 0,
      campaignId: 0,
      keyword: dto.keyword || null,
      domain: dto.domain,
      trafficType: dto.trafficType,
      referrerSource: dto.referrerSource || null,
      internalClicks: dto.internalClicks ?? 2,
      timeOnLanding: dto.timeOnLanding ?? 10,
      timeOnSubpage: dto.timeOnSubpage ?? 10,
      deviceType: dto.deviceType ?? 'DESKTOP',
    };

    const job = await this.queue.add('seo-session', data);

    return {
      message: 'Test job pushed to queue',
      jobId: job.id,
      queueName: SEO_QUEUE_NAME,
      data,
    };
  }
}
