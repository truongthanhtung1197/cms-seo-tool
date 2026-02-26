import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateColumnStatusTableOrders1745656320112
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'status');
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'status',
        type: 'varchar',
        isNullable: false,
      }),
    );
  }
  public async down(queryRunner: QueryRunner): Promise<void> {}
}
