import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateWithdrawalRequestDto {
  @ApiProperty({ example: 500000, description: 'Withdrawal amount' })
  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 'Rut tien thang 2' })
  @IsString()
  @IsOptional()
  note?: string;

  @ApiPropertyOptional({ example: 'Vietcombank' })
  @IsString()
  @IsOptional()
  bankName?: string;

  @ApiPropertyOptional({ example: '1234567890' })
  @IsString()
  @IsOptional()
  bankNumber?: string;

  @ApiPropertyOptional({ example: 'NGUYEN VAN A' })
  @IsString()
  @IsOptional()
  bankNameInCard?: string;

  @ApiPropertyOptional({ example: 'TRC20-address' })
  @IsString()
  @IsOptional()
  usdt?: string;
}
