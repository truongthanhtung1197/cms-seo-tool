import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddDomainOrderIdColumnToDomainsTable1758115037880
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'domains',
      new TableColumn({
        name: 'domain_order_id',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('domains', 'domain_order_id');
  }
}
