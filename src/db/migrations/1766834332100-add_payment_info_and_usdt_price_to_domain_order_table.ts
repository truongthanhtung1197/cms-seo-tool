import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPaymentInfoAndUsdtPriceToDomainOrderTable1766834332100
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains_orders',
      new TableColumn({
        name: 'payment_info',
        type: 'varchar',
        isNullable: true,
      }),
    );
    await queryRunner.addColumn(
      'domains_orders',
      new TableColumn({
        name: 'price_usd',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains_orders', 'payment_info');
    await queryRunner.dropColumn('domains_orders', 'price_usd');
  }
}
