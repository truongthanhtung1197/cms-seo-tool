import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { Cart } from 'src/cart/entities/cart.entity';
import { Domain } from 'src/domain/entities/domain.entity';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { Order } from 'src/order/entities/order.entity';
import { Role } from 'src/role/entities/role.entity';
import { Service } from 'src/service/entities/service.entity';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { BANK_NAME } from 'src/shared/constants/common.constants';
import { UserDomain } from 'src/user-domain/entities/user-domain.entity';
import { UserReview } from 'src/user-review/entities/user-review.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

@Entity('users')
export class User extends BaseEntity {
  @ApiProperty({ example: 'johndoe' })
  @Expose()
  @Column({ unique: true })
  username: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  @Expose()
  @Column({ nullable: true, default: null, name: 'display_name' })
  displayName: string;

  @ApiPropertyOptional({ example: null })
  @Expose()
  @Column({
    nullable: true,
    default: null,
    name: 'locked_at',
    type: 'timestamp',
  })
  lockedAt: Date | null;

  @ApiPropertyOptional({ example: null })
  @Expose()
  @Column({
    nullable: true,
    default: null,
    name: 'locked_by',
    type: 'bigint',
  })
  lockedBy: number;

  @ApiPropertyOptional({ example: 'john@example.com' })
  @Expose()
  @Column({ nullable: true })
  email: string;

  @Column()
  @Exclude()
  password: string;

  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ nullable: false, name: 'role_id' })
  roleId: number;

  @ApiPropertyOptional({ example: '@johndoe' })
  @Expose()
  @Column({ nullable: true, default: null, name: 'telegram_username' })
  telegramUsername: string;

  @ApiPropertyOptional({ example: '123456789' })
  @Expose()
  @Column({
    nullable: true,
    type: 'varchar',
    name: 'telegram_id',
  })
  telegramId: string;

  @ApiPropertyOptional({ example: null })
  @Expose()
  @Column({
    nullable: true,
    type: 'varchar',
    name: 'telegram_thread_id',
  })
  telegramThreadId: string | null;

  @ApiPropertyOptional({ example: '0901234567' })
  @Expose()
  @Column({ nullable: true, default: null, name: 'phone' })
  phone: string;

  @ApiPropertyOptional({ example: 'NGUYEN VAN A' })
  @Expose()
  @Column({ nullable: true, default: null, name: 'bank_name_in_card' })
  bankNameInCard: string;

  @ApiPropertyOptional({ example: '1234567890' })
  @Expose()
  @Column({ nullable: true, default: null, name: 'bank_number' })
  bankNumber: string;

  @ApiPropertyOptional({ example: BANK_NAME.Vietcombank, enum: BANK_NAME })
  @Expose()
  @Column({
    nullable: true,
    default: null,
    name: 'bank_name',
    type: 'enum',
    enum: BANK_NAME,
  })
  bankName: BANK_NAME;

  @ApiPropertyOptional({ example: 'TRC20-address' })
  @Column({ nullable: true, default: null, name: 'usdt' })
  usdt: string;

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

  @ApiPropertyOptional({ type: () => [Service] })
  @Expose()
  @OneToMany(() => Service, (service) => service.user)
  services: Service[];

  @ApiPropertyOptional({ type: () => [Order] })
  @Expose()
  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];

  @ApiPropertyOptional({ type: () => [Cart] })
  @Expose()
  @OneToMany(() => Cart, (cart) => cart.user)
  carts: Cart[];

  @ApiPropertyOptional({ type: () => Role })
  @Expose()
  @ManyToOne(() => Role, (role) => role.users, { eager: true })
  @JoinColumn({ name: 'role_id' })
  role?: Role;

  @ApiPropertyOptional({ type: () => [FileRelation] })
  @Expose()
  @OneToMany(() => FileRelation, (relation) => relation.user)
  fileRelations: FileRelation[];

  @ApiPropertyOptional({ type: () => [Domain] })
  @Expose()
  @OneToMany(() => Domain, (domain) => domain.user)
  domains: Domain[];

  @ApiPropertyOptional({ type: () => [UserDomain] })
  @Expose()
  @OneToMany(() => UserDomain, (userDomain) => userDomain.user)
  userDomains: UserDomain[];

  @ApiPropertyOptional({ type: () => [UserReview] })
  @Expose()
  @OneToMany(() => UserReview, (review) => review.user)
  reviewsReceived: UserReview[];

  @ApiPropertyOptional({ type: () => [UserReview] })
  @Expose()
  @OneToMany(() => UserReview, (review) => review.reviewer)
  reviewsGiven: UserReview[];
}
