import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddTelegramIdToTeams1758455281615 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'teams',
      new TableColumn({
        name: 'telegram_id',
        type: 'varchar',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('teams');
    const hasColumn = table?.findColumnByName('telegram_id');
    if (hasColumn) {
      await queryRunner.dropColumn('teams', 'telegram_id');
    }
  }
}
