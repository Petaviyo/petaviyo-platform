#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4217f12f9be09331d72c097f26e8dc6f6204d110235994b6e6bb73371c3ec577/contract';
import startContract from '../../snapshots/4217f12f9be09331d72c097f26e8dc6f6204d110235994b6e6bb73371c3ec577/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/43ae2098168e90b6f61dba86e0d486f58468459844f5f65ce5d0e97921400dee/contract';
import endContract from '../../snapshots/43ae2098168e90b6f61dba86e0d486f58468459844f5f65ce5d0e97921400dee/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'marketplaceAddress',
        columns: [
          col('buildingName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('city', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('cityCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('details', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('district', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('districtCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('donorId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isDefault', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('latitude', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('longitude', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('phone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('postalCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('province', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('provinceCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('recipientName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('streetAddress', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'marketplaceOrder',
        column: col('addressDetails', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'marketplaceOrder',
        column: col('district', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'marketplaceOrder',
        column: col('latitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'marketplaceOrder',
        column: col('longitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'marketplaceAddress',
        index: 'marketplaceAddress_donorId_idx_e0e8e1e7',
        columns: ['donorId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'marketplaceAddress',
        foreignKey: {
          name: 'marketplaceAddress_donorId_fkey',
          columns: ['donorId'],
          references: { schema: 'public', table: 'donor', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
