import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { CreateProxyDto } from './create-proxy.dto';

export class BulkCreateProxyDto {
  @ApiProperty({ type: [CreateProxyDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProxyDto)
  proxies: CreateProxyDto[];
}
