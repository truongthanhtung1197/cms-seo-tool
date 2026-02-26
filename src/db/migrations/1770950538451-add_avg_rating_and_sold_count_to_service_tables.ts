import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAvgRatingAndSoldCountToServiceTables1770950538451
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE services ADD COLUMN avg_rating DECIMAL(3,2) NULL DEFAULT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE services ADD COLUMN sold_count INT NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE services DROP COLUMN avg_rating`,
    );
    await queryRunner.query(
      `ALTER TABLE services DROP COLUMN sold_count`,
    );
  }
}
