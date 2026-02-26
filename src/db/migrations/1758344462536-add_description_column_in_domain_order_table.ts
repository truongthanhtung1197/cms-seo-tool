import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddDescriptionColumnInDomainOrderTable1758344462536
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains_orders',
      new TableColumn({
        name: 'description',
        type: 'varchar',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains_orders', 'description');
  }
}
