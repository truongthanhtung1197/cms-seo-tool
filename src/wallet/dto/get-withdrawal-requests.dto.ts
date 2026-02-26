import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { WITHDRAWAL_STATUS } from 'src/shared/constants/wallet.constant';
import { PaginationQueryDto } from 'src/shared/dto/paginationQueryDto.dto';

export class GetWithdrawalRequestsDto extends IntersectionType(
  PaginationQueryDto,
) {
  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: WITHDRAWAL_STATUS,
    enumName: 'WITHDRAWAL_STATUS',
  })
  @IsOptional()
  @IsEnum(WITHDRAWAL_STATUS)
  status?: WITHDRAWAL_STATUS;

  @ApiPropertyOptional({ description: 'Tìm theo mã yêu cầu', example: 'WD-' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo userId (người tạo yêu cầu)',
    type: Number,
  })
  @IsOptional()
  userId?: number;
}
