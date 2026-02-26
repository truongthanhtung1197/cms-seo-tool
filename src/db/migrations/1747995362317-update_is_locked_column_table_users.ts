import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateIsLockedColumnTableUsers1747995362317
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('users', 'is_blocked');
    await queryRunner.addColumns('users', [
      new TableColumn({
        name: 'locked_at',
        type: 'timestamp',
        isNullable: true,
        default: null,
      }),
      new TableColumn({
        name: 'locked_by',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'is_blocked',
        type: 'boolean',
        default: false,
      }),
    );
    await queryRunner.dropColumns('users', ['locked_at', 'locked_by']);
  }
}
