import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { WITHDRAWAL_STATUS } from 'src/shared/constants/wallet.constant';

export class UpdateWithdrawalStatusDto {
  @ApiProperty({
    enum: [
      WITHDRAWAL_STATUS.APPROVED,
      WITHDRAWAL_STATUS.REJECTED,
      WITHDRAWAL_STATUS.COMPLETED,
    ],
    description: 'Trạng thái mới',
  })
  @IsEnum(WITHDRAWAL_STATUS)
  @IsNotEmpty()
  status: WITHDRAWAL_STATUS;

  @ApiPropertyOptional({ description: 'Lý do từ chối (bắt buộc khi reject)' })
  @IsString()
  @IsOptional()
  rejectionReason?: string;
}
