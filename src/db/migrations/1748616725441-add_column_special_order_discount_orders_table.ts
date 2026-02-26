import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnSpecialOrderDiscountOrdersTable1748616725441
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'special_order_discount',
        type: 'decimal',
        precision: 10,
        scale: 2,
        default: 0,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'special_order_discount');
  }
}
