import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  SEO_DEVICE_TYPE,
  SEO_TRAFFIC_TYPE,
} from 'src/shared/constants/seo.constant';

export class CreateSeoCampaignDto {
  @ApiPropertyOptional({ example: 'seo tool keyword' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({ example: 'example.com' })
  @IsString()
  @Matches(/^[a-zA-Z0-9][-a-zA-Z0-9.]*\.[a-zA-Z]{2,}(\/.*)?$/, {
    message: 'domain must be a valid hostname or URL path',
  })
  domain: string;

  @ApiProperty({ enum: SEO_TRAFFIC_TYPE, example: SEO_TRAFFIC_TYPE.DIRECT })
  @IsEnum(SEO_TRAFFIC_TYPE)
  trafficType: SEO_TRAFFIC_TYPE;

  @ApiPropertyOptional({ example: 'facebook.com' })
  @IsOptional()
  @IsString()
  referrerSource?: string;

  @ApiProperty({ example: 100 })
  @IsInt()
  @Min(1)
  @Max(10000)
  totalSessions: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(0)
  internalClicks: number;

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

  @ApiPropertyOptional({ enum: SEO_DEVICE_TYPE, default: SEO_DEVICE_TYPE.DESKTOP })
  @IsOptional()
  @IsEnum(SEO_DEVICE_TYPE)
  deviceType?: SEO_DEVICE_TYPE;
}
