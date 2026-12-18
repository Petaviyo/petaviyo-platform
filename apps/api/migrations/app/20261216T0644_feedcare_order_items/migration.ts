#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/43ae2098168e90b6f61dba86e0d486f58468459844f5f65ce5d0e97921400dee/contract';
import startContract from '../../snapshots/43ae2098168e90b6f61dba86e0d486f58468459844f5f65ce5d0e97921400dee/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/aeb40e582cce24b41a0e7b7d674dfda00398ab25abd098d566e268fdf62d0636/contract';
import endContract from '../../snapshots/aeb40e582cce24b41a0e7b7d674dfda00398ab25abd098d566e268fdf62d0636/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'feedCareOrderItem',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('itemId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('itemName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('orderId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('unitPrice', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'feedCareOrderItem',
        index: 'feedCareOrderItem_itemId_idx_41357140',
        columns: ['itemId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'feedCareOrderItem',
        index: 'feedCareOrderItem_orderId_idx_d284871b',
        columns: ['orderId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'feedCareOrderItem',
        foreignKey: {
          name: 'feedCareOrderItem_orderId_fkey',
          columns: ['orderId'],
          references: { schema: 'public', table: 'feedCareOrder', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'feedCareOrderItem',
        foreignKey: {
          name: 'feedCareOrderItem_itemId_fkey',
          columns: ['itemId'],
          references: { schema: 'public', table: 'item', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
