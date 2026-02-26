import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateOrdersTable1744935719610 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('orders', [
      new TableColumn({
        name: 'domain_id',
        type: 'int',
        isNullable: false,
      }),
      new TableColumn({
        name: 'order_code',
        type: 'varchar',
        isNullable: false,
      }),
      new TableColumn({
        name: 'quantity',
        type: 'int',
        isNullable: false,
        default: 1,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'domain_id');
    await queryRunner.dropColumn('orders', 'order_code');
    await queryRunner.dropColumn('orders', 'quantity');
  }
}
