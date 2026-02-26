import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { nanoid } from 'nanoid';
import { Domain } from 'src/domain/entities/domain.entity';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { File } from 'src/file/entities/file.entity';
import { OrderDetail } from 'src/order-detail/entities/order-detail.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { ORDER_STATUS } from 'src/shared/constants/order.constant';
import { Team } from 'src/team/entities/team.entity';
import { User } from 'src/user/entities/user.entity';
import {
  BeforeInsert,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
} from 'typeorm';

@Entity('orders')
export class Order extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'user_id' })
  userId: number;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'team_id', nullable: true })
  teamId: number;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'partner_id', type: 'bigint', nullable: true })
  partnerId: number | null;

  @ApiProperty({ example: false })
  @Expose()
  @Column({ name: 'is_custom_service', type: 'boolean', default: false })
  isCustomService: boolean;

  @ApiProperty({ example: ORDER_STATUS.SALE_ORDER, enum: ORDER_STATUS })
  @Expose()
  @Column({
    type: 'enum',
    enum: ORDER_STATUS,
    default: ORDER_STATUS.SALE_ORDER,
  })
  status: ORDER_STATUS;

  @ApiPropertyOptional({ example: 1 })
  @Expose()
  @Column({ name: 'domain_id', nullable: true })
  domainId: number | null;

  @ApiProperty({ example: 'ODR-ABC123XYZ' })
  @Expose()
  @Column({ name: 'order_code', nullable: false, unique: true })
  orderCode?: string;

  @ApiPropertyOptional({ example: 'Thanh toán qua USDT' })
  @Expose()
  @Column({
    name: 'custom_service_payment_info',
    type: 'varchar',
    nullable: true,
  })
  customServicePaymentInfo: string;

  @ApiPropertyOptional({ example: 100.5 })
  @Expose()
  @Column({
    name: 'usdt',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  usdt: number;

  @ApiPropertyOptional({ example: '2025-01-01T00:00:00.000Z' })
  @Expose()
  @Column({ name: 'order_at', type: 'datetime', nullable: true })
  orderAt: Date;

  @ApiProperty({ example: 50000 })
  @Expose()
  @Column({
    name: 'discount',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
  })
  @Type(() => Number)
  discount: number;

  @ApiProperty({ example: 500000 })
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

  @ApiPropertyOptional({ example: 'https://example.com/bill.pdf' })
  @Expose()
  @Column({ name: 'bill_payment_link', type: 'varchar', nullable: true })
  billPaymentLink: string;

  @ApiProperty({ example: 0 })
  @Column({
    name: 'price_adjustment',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  @Type(() => Number)
  priceAdjustment: number;

  @ApiPropertyOptional({ example: '2025-01-01T00:00:00.000Z' })
  @Expose()
  @Column({
    name: 'update_status_at',
    type: 'timestamp',
    nullable: true,
  })
  updateStatusAt: Date;

  @ApiPropertyOptional({ type: () => Domain })
  @Expose()
  @OneToOne(() => Domain, (domain) => domain.id)
  @JoinColumn({ name: 'domain_id' })
  domain: Domain;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.orders)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @Expose()
  @OneToMany(() => FileRelation, (relation) => relation.order)
  fileRelations: FileRelation[];

  get files(): File[] {
    return this.fileRelations?.map((r) => r.file) || [];
  }

  @Expose()
  @BeforeInsert()
  generateOrderCode() {
    const id = nanoid(15).toUpperCase();
    this.orderCode = `ODR-${id}`;
  }

  @ApiPropertyOptional({ type: () => [OrderDetail] })
  @Expose()
  @OneToMany(() => OrderDetail, (orderDetail) => orderDetail.order)
  orderDetails: OrderDetail[];

  @ApiPropertyOptional({ type: () => Team })
  @Expose()
  @ManyToOne(() => Team, (team) => team.orders)
  @JoinColumn({ name: 'team_id' })
  team: Team;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'partner_id' })
  partner: User;
}
