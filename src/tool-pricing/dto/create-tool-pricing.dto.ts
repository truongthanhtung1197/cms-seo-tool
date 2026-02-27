import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateToolPricingDto {
  @ApiProperty({ example: 'DIRECT' })
  @IsString()
  variant: string;

  @ApiProperty({ example: 300 })
  @IsNumber()
  @Min(0)
  basePrice: number;

  @ApiProperty({ example: 50 })
  @IsNumber()
  @Min(0)
  unitPrice: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
