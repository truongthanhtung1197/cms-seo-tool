import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnBudgetTableDomains1744462584603
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains',
      new TableColumn({
        name: 'budget',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains', 'budget');
  }
}
