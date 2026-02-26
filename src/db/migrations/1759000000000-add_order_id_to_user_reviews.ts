import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderIdToUserReviews1759000000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE user_reviews
      ADD COLUMN order_id BIGINT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE user_reviews
      DROP COLUMN order_id
    `);
  }
}
