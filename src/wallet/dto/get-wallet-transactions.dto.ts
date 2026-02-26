import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { WALLET_TRANSACTION_TYPE } from 'src/shared/constants/wallet.constant';
import { PaginationQueryDto } from 'src/shared/dto/paginationQueryDto.dto';

export class GetWalletTransactionsDto extends IntersectionType(
  PaginationQueryDto,
) {
  @ApiPropertyOptional({
    description: 'Filter by transaction type',
    enum: WALLET_TRANSACTION_TYPE,
    enumName: 'WALLET_TRANSACTION_TYPE',
  })
  @IsOptional()
  @IsEnum(WALLET_TRANSACTION_TYPE)
  type?: WALLET_TRANSACTION_TYPE;
}

export class GetAllWalletTransactionsDto extends IntersectionType(
  PaginationQueryDto,
) {
  @ApiPropertyOptional({
    description: 'Filter by transaction type',
    enum: WALLET_TRANSACTION_TYPE,
    enumName: 'WALLET_TRANSACTION_TYPE',
  })
  @IsOptional()
  @IsEnum(WALLET_TRANSACTION_TYPE)
  type?: WALLET_TRANSACTION_TYPE;

  @ApiPropertyOptional({
    description: 'Filter by partner (user) ID',
    type: Number,
  })
  @IsOptional()
  userId?: number;
}
