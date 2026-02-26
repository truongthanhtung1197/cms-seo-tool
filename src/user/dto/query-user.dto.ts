import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { ROLE } from 'src/role/role.constant';
import {
  BaseQueryDto,
  PaginationQueryDto,
} from 'src/shared/dto/paginationQueryDto.dto';

export class QueryUserDto extends IntersectionType(
  PaginationQueryDto,
  BaseQueryDto,
) {
  @ApiPropertyOptional({
    description: 'Filter user by role',
    enum: ROLE,
    type: [ROLE],
    enumName: 'ROLE',
  })
  @IsOptional()
  @IsEnum(ROLE, { each: true })
  @Transform(({ value }) => (typeof value === 'string' ? [value] : value))
  role?: ROLE[];
}
