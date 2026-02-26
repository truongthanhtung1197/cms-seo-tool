import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddProposeCodeColumnInDomainOrderTable1758455281614
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains_orders',
      new TableColumn({
        name: 'propose_code',
        type: 'varchar',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {}
}
