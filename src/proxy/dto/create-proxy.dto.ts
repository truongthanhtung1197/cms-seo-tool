import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateProxyDto {
  @ApiProperty({ example: '192.168.1.1' })
  @IsString()
  host: string;

  @ApiProperty({ example: 8080 })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ example: 'user' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ example: 'pass' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ example: 'http' })
  @IsOptional()
  @IsIn(['http', 'https', 'socks5'])
  protocol?: string;

  @ApiPropertyOptional({ example: 'VN' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ example: 'datacenter' })
  @IsOptional()
  @IsIn(['residential', 'datacenter'])
  type?: string;
}
