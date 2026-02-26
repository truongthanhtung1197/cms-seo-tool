import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropRderServiceFK1753957389809 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Tìm tên constraint hiện tại
    const result = await queryRunner.query(`
        SELECT CONSTRAINT_NAME
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_NAME = 'orders'
          AND COLUMN_NAME = 'service_id'
          AND CONSTRAINT_SCHEMA = DATABASE()
          AND REFERENCED_TABLE_NAME IS NOT NULL;
      `);

    const constraintName = result[0]?.CONSTRAINT_NAME;

    // Xóa khóa ngoại nếu tồn tại
    if (constraintName) {
      await queryRunner.query(`
          ALTER TABLE orders DROP FOREIGN KEY \`${constraintName}\`;
        `);
    }

    // Đổi column sang cho phép null
    await queryRunner.query(`
        ALTER TABLE orders MODIFY service_id INT NULL;
      `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
        ALTER TABLE orders MODIFY service_id INT NOT NULL;
      `);

    await queryRunner.query(`
        ALTER TABLE orders
        ADD CONSTRAINT FK_orders_service
        FOREIGN KEY (service_id) REFERENCES services(id);
      `);
  }
}
