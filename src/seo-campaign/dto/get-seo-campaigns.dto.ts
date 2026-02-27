import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, Min } from 'class-validator';
import {
  SEO_CAMPAIGN_STATUS,
  SEO_TRAFFIC_TYPE,
} from 'src/shared/constants/seo.constant';

export class GetSeoCampaignsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({ enum: SEO_CAMPAIGN_STATUS })
  @IsOptional()
  @IsEnum(SEO_CAMPAIGN_STATUS)
  status?: SEO_CAMPAIGN_STATUS;

  @ApiPropertyOptional({ enum: SEO_TRAFFIC_TYPE })
  @IsOptional()
  @IsEnum(SEO_TRAFFIC_TYPE)
  trafficType?: SEO_TRAFFIC_TYPE;

  @ApiPropertyOptional({ example: 'DESC' })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';
}
