import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddAvgRatingToUsers1749622794000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'avg_rating',
        type: 'decimal',
        precision: 3,
        scale: 2,
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('users', 'avg_rating');
  }
}
