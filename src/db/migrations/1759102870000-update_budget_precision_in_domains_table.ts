import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateBudgetPrecisionInDomainsTable1759102870000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'domains',
      'budget',
      new TableColumn({
        name: 'budget',
        type: 'decimal',
        precision: 13,
        scale: 2,
        isNullable: true,
        default: 0,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'domains',
      'budget',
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
}
