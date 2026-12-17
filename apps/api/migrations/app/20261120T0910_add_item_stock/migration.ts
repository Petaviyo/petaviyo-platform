#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/1f3572ef525f35fae3687124e74f7acb39a50a68acdc3f9d1b57f8fac26e10a5/contract';
import endContract from '../../snapshots/1f3572ef525f35fae3687124e74f7acb39a50a68acdc3f9d1b57f8fac26e10a5/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/896207bb687d3179b9b57ecf4af8bdc9583e3af4cc6778166a0b92fb26e6963f/contract';
import startContract from '../../snapshots/896207bb687d3179b9b57ecf4af8bdc9583e3af4cc6778166a0b92fb26e6963f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'item',
        column: col('stock', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
