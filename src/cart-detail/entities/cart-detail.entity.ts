import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { Cart } from 'src/cart/entities/cart.entity';
import { Service } from 'src/service/entities/service.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';

@Entity('cart_details')
export class CartDetail extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'cart_id' })
  cartId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'service_id' })
  serviceId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'quantity', nullable: false, default: 1 })
  quantity: number;

  @ApiPropertyOptional({ type: () => Service })
  @Expose()
  @OneToOne(() => Service, (service) => service.id)
  @JoinColumn({ name: 'service_id' })
  service: Service;

  @ApiPropertyOptional({ type: () => Cart })
  @Expose()
  @ManyToOne(() => Cart, (cart) => cart.id)
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;
}
