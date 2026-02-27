import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Tool } from 'src/tool/entities/tool.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('tool_pricing')
export class ToolPricing extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'tool_id', type: 'bigint' })
  toolId: number;

  @ApiProperty({ example: 'DIRECT' })
  @Expose()
  @Column({ name: 'variant', type: 'varchar', length: 50 })
  variant: string;

  @ApiProperty({ example: 300 })
  @Expose()
  @Column({
    name: 'base_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  @Type(() => Number)
  basePrice: number;

  @ApiProperty({ example: 50 })
  @Expose()
  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  @Type(() => Number)
  unitPrice: number;

  @ApiProperty({ example: true })
  @Expose()
  @Column({ name: 'is_active', type: 'tinyint', default: 1 })
  isActive: boolean;

  @ApiPropertyOptional({ type: () => Tool })
  @ManyToOne(() => Tool, (tool) => tool.pricing)
  @JoinColumn({ name: 'tool_id' })
  tool: Tool;
}
