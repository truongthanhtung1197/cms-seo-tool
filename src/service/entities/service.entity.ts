import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { Complimentary } from 'src/complimentary/entities/complimentary.entity';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { SERVICE_STATUS } from 'src/shared/constants/service.constant';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

@Entity('services')
export class Service extends BaseEntity {
  @ApiProperty({ example: 'SEO Backlink Premium' })
  @Expose()
  @Column()
  name: string;

  @ApiProperty({ example: 500000 })
  @Expose()
  @Column({ default: 0 })
  price: number;

  @ApiProperty({ example: 10.0 })
  @Expose()
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: '0.00',
  })
  discount: number;

  @ApiPropertyOptional({ example: 'Dịch vụ backlink chất lượng cao' })
  @Expose()
  @Column({ nullable: true })
  description: string;

  @ApiProperty({ example: SERVICE_STATUS.APPROVED, enum: SERVICE_STATUS })
  @Expose()
  @Column({
    type: 'enum',
    enum: SERVICE_STATUS,
    default: SERVICE_STATUS.PENDING,
  })
  status: SERVICE_STATUS;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'user_id' })
  userId: number;

  @ApiPropertyOptional({ example: 4.5 })
  @Expose()
  @Column({
    name: 'avg_rating',
    type: 'decimal',
    precision: 3,
    scale: 2,
    nullable: true,
    default: null,
  })
  @Type(() => Number)
  avgRating: number;

  @ApiProperty({ example: 10 })
  @Expose()
  @Column({ name: 'sold_count', type: 'int', default: 0 })
  soldCount: number;

  @ApiPropertyOptional({ type: () => User })
  @ManyToOne(() => User, (user) => user.services)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => [Complimentary] })
  @OneToMany(() => Complimentary, (complimentary) => complimentary.service)
  complimentaries: Complimentary[];

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @OneToMany(() => FileRelation, (relation) => relation.service)
  fileRelations: FileRelation[];
}
