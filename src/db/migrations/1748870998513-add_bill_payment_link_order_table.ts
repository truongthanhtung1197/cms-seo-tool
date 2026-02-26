import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddBillPaymentLinkOrderTable1748870998513
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'bill_payment_link',
        type: 'varchar',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'bill_payment_link');
  }
}
