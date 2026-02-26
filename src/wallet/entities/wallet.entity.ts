import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import { User } from 'src/user/entities/user.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { WalletTransaction } from './wallet-transaction.entity';
import { WithdrawalRequest } from './withdrawal-request.entity';

@Entity('wallets')
export class Wallet extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Index({ unique: true })
  @Column({ name: 'user_id' })
  userId: number;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({
    name: 'balance',
    type: 'decimal',
    precision: 18,
    scale: 2,
    default: 0,
  })
  @Type(() => Number)
  balance: number;

  @ApiProperty({ example: 'VND' })
  @Expose()
  @Column({ name: 'currency', type: 'varchar', length: 10, default: 'VND' })
  currency: string;

  @ApiPropertyOptional({ type: () => User })
  @Expose()
  @OneToOne(() => User, (user) => user.id)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiPropertyOptional({ type: () => [WalletTransaction] })
  @Expose()
  @OneToMany(() => WalletTransaction, (txn) => txn.wallet)
  transactions: WalletTransaction[];

  @ApiPropertyOptional({ type: () => [WithdrawalRequest] })
  @Expose()
  @OneToMany(() => WithdrawalRequest, (req) => req.wallet)
  withdrawalRequests: WithdrawalRequest[];
}
