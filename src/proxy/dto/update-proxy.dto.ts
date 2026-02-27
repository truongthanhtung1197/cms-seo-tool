import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { CreateProxyDto } from './create-proxy.dto';

export class UpdateProxyDto extends PartialType(CreateProxyDto) {
  @ApiPropertyOptional({ example: 'active' })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: string;
}
