import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddIsCustomServiceForOrdersTable1767016868706
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'orders',
      new TableColumn({
        name: 'is_custom_service',
        type: 'boolean',
        default: false,
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('orders', 'is_custom_service');
  }
}
