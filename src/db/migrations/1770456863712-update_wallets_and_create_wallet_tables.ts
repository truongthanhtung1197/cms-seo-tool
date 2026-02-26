import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableIndex,
} from 'typeorm';

export class UpdateWalletsAndCreateWalletTables1770456863712
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Update wallets table: add currency, increase balance precision, add unique index on user_id
    await queryRunner.changeColumn(
      'wallets',
      'balance',
      new TableColumn({
        name: 'balance',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
      }),
    );

    const walletsTable = await queryRunner.getTable('wallets');
    if (!walletsTable?.findColumnByName('currency')) {
      await queryRunner.addColumn(
        'wallets',
        new TableColumn({
          name: 'currency',
          type: 'varchar',
          length: '10',
          default: "'VND'",
        }),
      );
    }

    const hasUniqueIndex = walletsTable?.indices.some(
      (idx) => idx.name === 'IDX_wallets_user_id_unique',
    );
    if (!hasUniqueIndex) {
      await queryRunner.createIndex(
        'wallets',
        new TableIndex({
          name: 'IDX_wallets_user_id_unique',
          columnNames: ['user_id'],
          isUnique: true,
        }),
      );
    }

    // 2. Create wallet_transactions table
    const hasWalletTransactions = await queryRunner.hasTable(
      'wallet_transactions',
    );
    if (!hasWalletTransactions) {
      await queryRunner.createTable(
        new Table({
          name: 'wallet_transactions',
          columns: [
            {
              name: 'id',
              type: 'bigint',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            { name: 'wallet_id', type: 'bigint' },
            {
              name: 'type',
              type: 'varchar',
            },
            {
              name: 'amount',
              type: 'decimal',
              precision: 18,
              scale: 2,
            },
            {
              name: 'balance_before',
              type: 'decimal',
              precision: 18,
              scale: 2,
            },
            {
              name: 'balance_after',
              type: 'decimal',
              precision: 18,
              scale: 2,
            },
            {
              name: 'reference_type',
              type: 'varchar',
            },
            { name: 'reference_id', type: 'bigint' },
            {
              name: 'description',
              type: 'varchar',
              isNullable: true,
              default: null,
            },
            {
              name: 'metadata',
              type: 'json',
              isNullable: true,
              default: null,
            },
            {
              name: 'created_at',
              type: 'datetime',
              default: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'updated_at',
              type: 'datetime',
              default: 'CURRENT_TIMESTAMP',
              onUpdate: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'deleted_at',
              type: 'datetime',
              isNullable: true,
              default: null,
            },
          ],
          indices: [
            {
              columnNames: ['reference_type'],
              name: 'IDX_wallet_transactions_reference_type',
            },
            {
              columnNames: ['reference_id'],
              name: 'IDX_wallet_transactions_reference_id',
            },
          ],
        }),
      );
    }

    // 3. Create withdrawal_requests table
    const hasWithdrawalRequests = await queryRunner.hasTable(
      'withdrawal_requests',
    );
    if (!hasWithdrawalRequests) {
      await queryRunner.createTable(
        new Table({
          name: 'withdrawal_requests',
          columns: [
            {
              name: 'id',
              type: 'bigint',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            {
              name: 'code',
              type: 'varchar',
              isUnique: true,
            },
            { name: 'wallet_id', type: 'bigint' },
            { name: 'user_id', type: 'bigint' },
            {
              name: 'amount',
              type: 'decimal',
              precision: 18,
              scale: 2,
            },
            {
              name: 'note',
              type: 'text',
              isNullable: true,
              default: null,
            },
            {
              name: 'status',
              type: 'varchar',
              length: '20',
              isNullable: false,
              default: "'PENDING'",
            },
            { name: 'bank_name', type: 'varchar' },
            { name: 'bank_number', type: 'varchar' },
            { name: 'bank_name_in_card', type: 'varchar' },
            {
              name: 'usdt',
              type: 'varchar',
              isNullable: true,
              default: null,
            },
            {
              name: 'reviewed_by',
              type: 'bigint',
              isNullable: true,
              default: null,
            },
            {
              name: 'reviewed_at',
              type: 'datetime',
              isNullable: true,
              default: null,
            },
            {
              name: 'rejection_reason',
              type: 'text',
              isNullable: true,
              default: null,
            },
            {
              name: 'created_at',
              type: 'datetime',
              default: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'updated_at',
              type: 'datetime',
              default: 'CURRENT_TIMESTAMP',
              onUpdate: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'deleted_at',
              type: 'datetime',
              isNullable: true,
              default: null,
            },
          ],
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('withdrawal_requests');
    await queryRunner.dropTable('wallet_transactions');

    await queryRunner.dropIndex('wallets', 'IDX_wallets_user_id_unique');
    await queryRunner.dropColumn('wallets', 'currency');
    await queryRunner.changeColumn(
      'wallets',
      'balance',
      new TableColumn({
        name: 'balance',
        type: 'decimal',
        precision: 12,
        scale: 2,
        default: 0,
      }),
    );
  }
}
