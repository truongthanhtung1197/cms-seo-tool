import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { CartDetail } from 'src/cart-detail/entities/cart-detail.entity';

export class CreateOrderItemDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  serviceId: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  quantity: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  cartDetailId: number;

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsString()
  @IsOptional()
  orderAt?: Date;
}

export class CreateOrderListDto {
  @ApiProperty({
    type: [CartDetail],
    example: [
      {
        serviceId: 1,
        quantity: 10,
        cartDetailId: 1,
        orderAt: new Date(),
      },
    ],
  })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  @ArrayMinSize(1)
  orderItems: CreateOrderItemDto[];

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsNotEmpty()
  domainId: number;

  @ApiProperty({ example: 100000 })
  @IsNumber()
  @IsNotEmpty()
  totalPrice: number;
}
