import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class RemoveAssignedUserIdDomainTable1751375689333
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains', 'assigned_user_id');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains',
      new TableColumn({
        name: 'assigned_user_id',
        type: 'bigint',
        isNullable: true,
      }),
    );
  }
}
