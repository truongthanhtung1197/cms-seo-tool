import { SERVICE_STATUS } from 'src/shared/constants/service.constant';
import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddColumnsStatusTableServices1744298049405
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'services',
      new TableColumn({
        name: 'status',
        type: 'varchar',
        length: '255',
        default: `'${SERVICE_STATUS.PENDING}'`,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('services', 'status');
  }
}
