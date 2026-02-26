import { ApiProperty } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';

export class CreateCartDetailDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  serviceId: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  quantity: number;
}
