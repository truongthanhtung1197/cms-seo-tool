import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class ChangeTelegramThreadIdIntToVarchar1766418529529
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'teams',
      'telegram_thread_id',
      new TableColumn({
        name: 'telegram_thread_id',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.changeColumn(
      'teams',
      'telegram_thread_id',
      new TableColumn({
        name: 'telegram_thread_id',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
    );
  }
}
