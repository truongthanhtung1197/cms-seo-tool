import { MigrationInterface, QueryRunner, TableForeignKey } from 'typeorm';

export class RemoveDomainIdTableServices1744296516328
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('services');

    if (!table) {
      throw new Error('Table services not found');
    }

    const foreignKey = table.foreignKeys.find((fk) =>
      fk.columnNames.includes('domain_id'),
    );

    if (foreignKey) {
      await queryRunner.dropForeignKey('services', foreignKey);
    }
    await queryRunner.dropColumn('services', 'domain_id');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createForeignKey(
      'services',
      new TableForeignKey({
        columnNames: ['domain_id'],
        referencedTableName: 'domains',
        referencedColumnNames: ['id'],
      }),
    );
  }
}
