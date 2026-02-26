import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Order } from 'src/order/entities/order.entity';
import { Service } from 'src/service/entities/service.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { JsonTransformer } from 'src/shared/utils';
import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';

@Entity('order_details')
export class OrderDetail extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Column({ name: 'order_id', nullable: false })
  orderId: number;

  @ApiProperty({ example: 1 })
  @Column({ name: 'service_id' })
  serviceId: number;

  @ApiProperty({ example: 1 })
  @Column({ name: 'quantity', nullable: false, default: 1 })
  quantity: number;

  @ApiProperty({ example: 10000 })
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
  @Column({
    name: 'price',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: false,
  })
  @Type(() => Number)
  price: number;

  @ApiPropertyOptional({ example: { name: 'Service', price: 500000 } })
  @Column({
    name: 'service_metadata',
    type: 'json',
    nullable: true,
    transformer: JsonTransformer,
  })
  serviceMetadata: any;

  @ApiPropertyOptional({ type: () => Service })
  @OneToOne(() => Service, (service) => service.id)
  @JoinColumn({ name: 'service_id' })
  service: Service;

  @ApiPropertyOptional({ type: () => Order })
  @ManyToOne(() => Order, (order) => order.id)
  @JoinColumn({ name: 'order_id' })
  order: Order;
}
