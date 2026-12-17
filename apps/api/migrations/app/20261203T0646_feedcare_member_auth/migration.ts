#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/e28a1b473709bd320c786397bb6f3622ba2ef440ab379bf02bdb1ac6e2a526c1/contract';
import endContract from '../../snapshots/e28a1b473709bd320c786397bb6f3622ba2ef440ab379bf02bdb1ac6e2a526c1/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f2e966f05c816d30b5c98d9c410e353b002f8bad47588b32da8def457c59e783/contract';
import startContract from '../../snapshots/f2e966f05c816d30b5c98d9c410e353b002f8bad47588b32da8def457c59e783/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'donorSession',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('donorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('expiresAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'donor',
        column: col('passwordHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'donorSession',
        constraint: 'donorSession_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'donorSession',
        index: 'donorSession_donorId_idx_e0e8e1e7',
        columns: ['donorId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'donorSession',
        foreignKey: {
          name: 'donorSession_donorId_fkey',
          columns: ['donorId'],
          references: { schema: 'public', table: 'donor', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
