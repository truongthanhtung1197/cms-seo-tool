import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTelegramThreadIdToTeam1766411968588
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'teams',
      new TableColumn({
        name: 'telegram_thread_id',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('teams', 'telegram_thread_id');
  }
}
