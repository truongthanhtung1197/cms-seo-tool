import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPaidAtToDomainOrdersTable1767936700034 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE domains_orders
            ADD COLUMN paid_at TIMESTAMP NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE domains_orders
            DROP COLUMN paid_at
        `);
    }

}
