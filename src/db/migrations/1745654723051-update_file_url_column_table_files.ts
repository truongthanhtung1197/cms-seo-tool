import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateFileUrlColumnTableFiles1745654723051
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('files', 'file_url');
    await queryRunner.addColumn(
      'files',
      new TableColumn({
        name: 'path',
        type: 'varchar',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('files', 'path');
    await queryRunner.addColumn(
      'files',
      new TableColumn({
        name: 'file_url',
        type: 'varchar',
      }),
    );
  }
}
