import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnTeamIdDomainsTable1751027369559
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains',
      new TableColumn({
        name: 'team_id',
        type: 'int',
        isNullable: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains', 'team_id');
  }
}
