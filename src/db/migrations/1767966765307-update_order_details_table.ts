import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateOrderDetailsTable1767966765307
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE order_details
      DROP COLUMN anchor_text_1,
      DROP COLUMN anchor_text_2,
      DROP COLUMN url_1,
      DROP COLUMN url_2,
      DROP COLUMN link_drive,
      DROP COLUMN expired_at,
      DROP COLUMN new_or_renew,
      DROP COLUMN warranty_period
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE order_details
      ADD COLUMN anchor_text_1 VARCHAR(255) DEFAULT NULL,
      ADD COLUMN anchor_text_2 VARCHAR(255) DEFAULT NULL,
      ADD COLUMN url_1 VARCHAR(255) DEFAULT NULL,
      ADD COLUMN url_2 VARCHAR(255) DEFAULT NULL,
      ADD COLUMN link_drive VARCHAR(255) DEFAULT NULL,
      ADD COLUMN expired_at DATETIME DEFAULT NULL,
      ADD COLUMN new_or_renew VARCHAR(255) DEFAULT NULL,
      ADD COLUMN warranty_period VARCHAR(255) DEFAULT NULL
    `);
  }
}
