import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Column, Entity, OneToMany } from 'typeorm';
import { ToolPricing } from 'src/tool-pricing/entities/tool-pricing.entity';

@Entity('tools')
export class Tool extends BaseEntity {
  @ApiProperty({ example: 'seo-traffic' })
  @Expose()
  @Column({ name: 'slug', type: 'varchar', length: 100, unique: true })
  slug: string;

  @ApiProperty({ example: 'SEO Traffic Simulation' })
  @Expose()
  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  @ApiPropertyOptional({ example: 'Simulate organic traffic' })
  @Expose()
  @Column({ name: 'description', type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ example: true })
  @Expose()
  @Column({ name: 'is_active', type: 'tinyint', default: 1 })
  isActive: boolean;

  @OneToMany(() => ToolPricing, (tp) => tp.tool)
  pricing: ToolPricing[];
}
