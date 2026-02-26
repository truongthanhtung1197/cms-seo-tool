import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class RemoveDomainIdComplimentariesTable1744931945662
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('complimentaries', 'domain_id');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'complimentaries',
      new TableColumn({
        name: 'domain_id',
        type: 'bigint',
        isNullable: true,
        default: null,
      }),
    );
  }
}
