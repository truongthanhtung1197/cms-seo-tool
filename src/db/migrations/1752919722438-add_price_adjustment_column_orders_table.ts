import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPriceAdjustmentColumnOrdersTable1752919722438
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'price_adjustment',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'price_adjustment');
  }
}
