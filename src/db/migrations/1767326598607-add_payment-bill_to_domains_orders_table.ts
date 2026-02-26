import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddPaymentBillToDomainsOrdersTable1767326598607
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains_orders',
      new TableColumn({
        name: 'payment_bill',
        type: 'varchar',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains_orders', 'payment_bill');
  }
}
