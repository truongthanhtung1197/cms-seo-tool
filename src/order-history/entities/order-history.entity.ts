import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { Order } from 'src/order/entities/order.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { ORDER_HISTORY_TYPE } from 'src/shared/constants/order.constant';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('order_histories')
export class OrderHistory extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'order_id', type: 'bigint' })
  orderId: number;

  @ApiProperty({ example: ORDER_HISTORY_TYPE.CREATE_ORDER, enum: ORDER_HISTORY_TYPE })
  @Expose()
  @Column({
    type: 'enum',
    enum: ORDER_HISTORY_TYPE,
    name: 'type',
  })
  @IsEnum(ORDER_HISTORY_TYPE)
  @IsNotEmpty()
  type: ORDER_HISTORY_TYPE;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  @ApiPropertyOptional({ example: { before: 'PENDING', after: 'APPROVED' } })
  @Expose()
  @Column({ name: 'metadata', type: 'json', nullable: true })
  metadata: any;

  @ApiPropertyOptional({ type: () => Order })
  @Expose()
  @ManyToOne(() => Order, (order) => order.id)
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @ManyToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'user_id' })
  user: User;
}
