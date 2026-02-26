import { MigrationInterface, QueryRunner } from 'typeorm';

export class ModifyStatusColumnInDomainsTable1758120139296
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE domains
            MODIFY COLUMN status VARCHAR(32) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {}
}
