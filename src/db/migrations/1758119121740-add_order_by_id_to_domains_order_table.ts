import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddOrderByIdToDomainsOrderTable1758119121740
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains_orders',
      new TableColumn({
        name: 'order_by_id',
        type: 'bigint',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains_orders', 'order_by_id');
  }
}
