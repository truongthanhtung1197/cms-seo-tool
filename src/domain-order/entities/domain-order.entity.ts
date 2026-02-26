import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { nanoid } from 'nanoid';
import { Domain } from 'src/domain/entities/domain.entity';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { File } from 'src/file/entities/file.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { DOMAIN_ORDER_STATUS } from 'src/shared/constants/domain-order.constant';
import { User } from 'src/user/entities/user.entity';
import {
  BeforeInsert,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';

@Entity('domains_orders')
export class DomainOrder extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'order_by_id' })
  orderByUserId: number;

  @ApiProperty({
    example: DOMAIN_ORDER_STATUS.REQUESTED,
    enum: DOMAIN_ORDER_STATUS,
  })
  @Expose()
  @Column({
    type: 'enum',
    enum: DOMAIN_ORDER_STATUS,
    default: DOMAIN_ORDER_STATUS.REQUESTED,
  })
  status: DOMAIN_ORDER_STATUS;

  @ApiProperty({ example: 'ODR-ABC123XYZ' })
  @Expose()
  @Column({ name: 'order_code', nullable: false, unique: true })
  orderCode?: string;

  @ApiPropertyOptional({ example: 'PROP-001' })
  @Expose()
  @Column({ name: 'propose_code', nullable: true })
  proposeCode?: string;

  @ApiPropertyOptional({ example: 'Mua domain cho dự án ABC' })
  @Expose()
  @Column({ name: 'description', nullable: true })
  description?: string;

  @ApiProperty({ example: 5000000 })
  @Expose()
  @Column({
    name: 'price',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
  })
  @Type(() => Number)
  price: number;

  @ApiPropertyOptional({ example: 'Thanh toán qua ngân hàng' })
  @Expose()
  @Column({
    name: 'payment_info',
    type: 'varchar',
    nullable: true,
  })
  paymentInfo: string;

  @ApiPropertyOptional({ example: 200.5 })
  @Expose()
  @Column({
    name: 'price_usd',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  priceUsd: number;

  @ApiPropertyOptional({ example: '2025-01-01T00:00:00.000Z' })
  @Expose()
  @Column({ name: 'paid_at', type: 'timestamp', nullable: true })
  paidAt: Date;

  @ApiPropertyOptional({ example: 5 })
  @Expose()
  domainsCount?: number;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.orders)
  @JoinColumn({ name: 'order_by_id' })
  user: User;

  @Expose()
  @BeforeInsert()
  generateOrderCode() {
    const id = nanoid(15).toUpperCase();
    this.orderCode = `ODR-${id}`;
  }

  @ApiPropertyOptional({ type: () => [Domain] })
  @Expose()
  @OneToMany(() => Domain, (domain) => domain.domainOrder)
  domains: Domain[];

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @Expose()
  @OneToMany(() => FileRelation, (relation) => relation.domainOrder)
  fileRelations: FileRelation[];

  get paymentBillFiles(): File[] {
    return this.fileRelations?.map((r) => r.file) || [];
  }
}
