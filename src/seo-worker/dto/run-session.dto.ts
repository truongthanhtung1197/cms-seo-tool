import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { FlowType } from '../flows/flow.types';

export class ProxyConfigDto {
  @ApiProperty({ enum: ['http', 'https', 'socks5'] })
  @IsEnum(['http', 'https', 'socks5'])
  protocol: 'http' | 'https' | 'socks5';

  @ApiProperty()
  @IsString()
  host: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  password?: string;
}

export class RunSessionDto {
  @ApiProperty({ enum: FlowType })
  @IsEnum(FlowType)
  flow: FlowType;

  @ApiProperty({ example: 'https://example.com' })
  @IsUrl()
  url: string;

  @ApiPropertyOptional({ description: 'Required for GOOGLE_SEARCH flow' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({ default: 10, minimum: 3, maximum: 60 })
  @IsInt()
  @Min(3)
  @Max(60)
  dwellSeconds: number = 10; // thời gian ở lại trên mỗi page

  @ApiProperty({ default: 2, minimum: 0, maximum: 5 })
  @IsInt()
  @Min(0)
  @Max(5)
  internalLinksCount: number = 2;

  @ApiPropertyOptional({
    default: false,
    description: 'Set false to see browser (dev/debug)',
  })
  @IsOptional()
  @IsBoolean()
  headless?: boolean = false;

  @ApiPropertyOptional({ type: ProxyConfigDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProxyConfigDto)
  proxy?: ProxyConfigDto;
}
