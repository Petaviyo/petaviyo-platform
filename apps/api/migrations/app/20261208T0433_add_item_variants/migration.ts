#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4217f12f9be09331d72c097f26e8dc6f6204d110235994b6e6bb73371c3ec577/contract';
import endContract from '../../snapshots/4217f12f9be09331d72c097f26e8dc6f6204d110235994b6e6bb73371c3ec577/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/53393645b19053ed710dec186f5402143a43b7af9a41bc4bb055bd7ef2ffe7ae/contract';
import startContract from '../../snapshots/53393645b19053ed710dec186f5402143a43b7af9a41bc4bb055bd7ef2ffe7ae/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'cartItem',
        constraint: 'cartItem_cartId_itemId_key',
      }),
      this.createTable({
        schema: 'public',
        table: 'itemVariant',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('itemId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('price', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('stock', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'cartItem',
        column: col('variantId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'cartItem',
        column: col('variantKey', 'text', {
          notNull: true,
          default: lit('BASE'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'marketplaceOrderItem',
        column: col('variantId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'marketplaceOrderItem',
        column: col('variantName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'productReview',
        column: col('variantId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'productReview',
        column: col('variantName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'cartItem',
        constraint: 'cartItem_cartId_itemId_variantKey_key',
        columns: ['cartId', 'itemId', 'variantKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'cartItem',
        index: 'cartItem_variantId_idx_e16bb45d',
        columns: ['variantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'itemVariant',
        index: 'itemVariant_itemId_idx_41357140',
        columns: ['itemId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'marketplaceOrderItem',
        index: 'marketplaceOrderItem_variantId_idx_e16bb45d',
        columns: ['variantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'productReview',
        index: 'productReview_variantId_idx_e16bb45d',
        columns: ['variantId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'itemVariant',
        foreignKey: {
          name: 'itemVariant_itemId_fkey',
          columns: ['itemId'],
          references: { schema: 'public', table: 'item', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'cartItem',
        foreignKey: {
          name: 'cartItem_variantId_fkey',
          columns: ['variantId'],
          references: { schema: 'public', table: 'itemVariant', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'marketplaceOrderItem',
        foreignKey: {
          name: 'marketplaceOrderItem_variantId_fkey',
          columns: ['variantId'],
          references: { schema: 'public', table: 'itemVariant', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'productReview',
        foreignKey: {
          name: 'productReview_variantId_fkey',
          columns: ['variantId'],
          references: { schema: 'public', table: 'itemVariant', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
