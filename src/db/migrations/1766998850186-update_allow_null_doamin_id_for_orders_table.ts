import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateAllowNullDoaminIdForOrdersTable1766998850186
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`orders\` MODIFY COLUMN \`domain_id\` BIGINT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`orders\` MODIFY COLUMN \`domain_id\` BIGINT NOT NULL`,
    );
  }
}
