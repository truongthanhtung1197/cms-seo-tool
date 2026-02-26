import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { SERVICE_STATUS } from 'src/shared/constants/service.constant';

export class CreateServiceDto {
  @ApiProperty({ example: 'Service Name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 100000, default: 0 })
  @IsOptional()
  @IsNumber()
  price: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsNumber()
  @IsOptional()
  discount: number;

  @ApiProperty({ example: 'Service Description', required: false })
  @IsString()
  @IsOptional()
  description: string;

  @ApiProperty({ example: SERVICE_STATUS.PENDING })
  @IsEnum(SERVICE_STATUS)
  @IsOptional()
  status: SERVICE_STATUS;

  @ApiProperty({
    example: ['Complimentary 1', 'Complimentary 2'],
    required: false,
  })
  @IsArray()
  @IsOptional()
  complimentaries?: string[];

  @ApiPropertyOptional({ example: 1, description: 'File ID for service image' })
  @IsNumber()
  @IsOptional()
  imageId?: number;
}
