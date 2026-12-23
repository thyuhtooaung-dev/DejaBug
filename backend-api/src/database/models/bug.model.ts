import {
  index,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
  vector,
} from 'drizzle-orm/pg-core';

export const bugs = pgTable(
  'bugs',
  {
    id: serial('id').primaryKey(),
    title: varchar('title', { length: 255 }).notNull(),
    framework: varchar('framework', { length: 40 }).default('other').notNull(),
    project: varchar('project', { length: 120 }),
    errorLog: text('error_log').notNull(),
    solution: text('solution').notNull(),
    notes: text('notes'),
    rootCause: text('root_cause').notNull(),
    explanationMy: text('explanation_my').notNull(),
    tags: text('tags').array().default([]).notNull(),
    embedding: vector('embedding', { dimensions: 768 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('bugs_framework_idx').on(table.framework),
    index('bugs_tags_gin_idx').using('gin', table.tags),
    index('bugs_embedding_hnsw_idx').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops'),
    ),
  ],
);

export type BugRow = typeof bugs.$inferSelect;
export type NewBugRow = typeof bugs.$inferInsert;
export type PublicBug = Omit<BugRow, 'embedding'>;
