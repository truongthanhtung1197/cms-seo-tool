import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class UpdateTableFiles1745673015372 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumns('files', ['transaction_id', 'order_id']);
    await queryRunner.addColumns('files', [
      new TableColumn({
        name: 'name',
        type: 'varchar',
        isNullable: true,
      }),
      new TableColumn({
        name: 'description',
        type: 'varchar',
        isNullable: true,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {}
}
