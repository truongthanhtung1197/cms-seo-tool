import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { SERVICE_STATUS } from 'src/shared/constants/service.constant';
import {
  BaseQueryDto,
  PaginationQueryDto,
} from 'src/shared/dto/paginationQueryDto.dto';

export class GetServiceDto extends IntersectionType(
  PaginationQueryDto,
  BaseQueryDto,
) {
  @ApiPropertyOptional({
    description: 'Filter service by status',
    enum: SERVICE_STATUS,
    type: [SERVICE_STATUS],
    enumName: 'SERVICE_STATUS',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? [value] : value))
  @IsEnum(SERVICE_STATUS, { each: true })
  status?: SERVICE_STATUS[];

  @ApiPropertyOptional({
    description: 'Filter service by partner id',
    type: String,
  })
  @IsOptional()
  @IsString()
  partnerId?: string;
}
