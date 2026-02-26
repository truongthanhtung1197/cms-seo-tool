import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { BaseEntity } from 'src/shared/baseEntity.entity';
import {
  WALLET_REFERENCE_TYPE,
  WALLET_TRANSACTION_TYPE,
} from 'src/shared/constants/wallet.constant';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { Wallet } from './wallet.entity';

@Entity('wallet_transactions')
export class WalletTransaction extends BaseEntity {
  @ApiProperty({ example: 1 })
  @Expose()
  @Column({ name: 'wallet_id' })
  walletId: number;

  @ApiProperty({
    example: WALLET_TRANSACTION_TYPE.ORDER_COMPLETED,
    enum: WALLET_TRANSACTION_TYPE,
  })
  @Expose()
  @Column({
    name: 'type',
    type: 'varchar',
  })
  type: WALLET_TRANSACTION_TYPE;

  @ApiProperty({ example: 500000 })
  @Expose()
  @Column({
    name: 'amount',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  @Type(() => Number)
  amount: number;

  @ApiProperty({ example: 0 })
  @Expose()
  @Column({
    name: 'balance_before',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  @Type(() => Number)
  balanceBefore: number;

  @ApiProperty({ example: 500000 })
  @Expose()
  @Column({
    name: 'balance_after',
    type: 'decimal',
    precision: 18,
    scale: 2,
  })
  @Type(() => Number)
  balanceAfter: number;

  @ApiProperty({
    example: WALLET_REFERENCE_TYPE.ORDER,
    enum: WALLET_REFERENCE_TYPE,
  })
  @Expose()
  @Index()
  @Column({
    name: 'reference_type',
    type: 'varchar',
  })
  referenceType: WALLET_REFERENCE_TYPE;

  @ApiProperty({ example: 1 })
  @Expose()
  @Index()
  @Column({ name: 'reference_id' })
  referenceId: number;

  @ApiPropertyOptional({ example: 'Commission from order ODR-ABC123' })
  @Expose()
  @Column({ name: 'description', type: 'varchar', nullable: true })
  description: string | null;

  @ApiPropertyOptional({ example: { orderCode: 'ODR-ABC123' } })
  @Expose()
  @Column({ name: 'metadata', type: 'simple-json', nullable: true })
  metadata: Record<string, any> | null;

  @ApiPropertyOptional({ type: () => Wallet })
  @Expose()
  @ManyToOne(() => Wallet, (wallet) => wallet.transactions)
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet;
}
