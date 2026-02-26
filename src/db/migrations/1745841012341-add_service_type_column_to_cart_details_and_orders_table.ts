import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddServiceTypeColumnToCartDetailsAndOrdersTable1745841012341
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'cart_details',
      new TableColumn({
        name: 'service_type',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'service_type',
        type: 'varchar',
        default: null,
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('cart_details', 'service_type');
    await queryRunner.dropColumn('orders', 'service_type');
  }
}
