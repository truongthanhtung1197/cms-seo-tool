import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnsUserIdTableDomains1744299681143
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains',
      new TableColumn({
        name: 'user_id',
        type: 'int',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains', 'user_id');
  }
}
