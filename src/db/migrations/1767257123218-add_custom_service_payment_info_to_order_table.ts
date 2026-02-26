import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomServicePaymentInfoToOrderTable1767257123218
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`orders\` ADD COLUMN \`custom_service_payment_info\` VARCHAR(500) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`orders\` DROP COLUMN \`custom_service_payment_info\``,
    );
  }
}
