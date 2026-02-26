import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UploadWithdrawalBillsDto {
  @ApiProperty({
    description: 'File IDs bill chuyển khoản (1-5 files)',
    type: [Number],
    example: [1, 2],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsInt({ each: true })
  @Type(() => Number)
  fileIds: number[];
}
