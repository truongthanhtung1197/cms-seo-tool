import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnNoteTableServices1745153885337
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'services',
      new TableColumn({
        name: 'note',
        type: 'varchar',
        isNullable: true,
        default: null,
        length: '500',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('services', 'note');
  }
}
