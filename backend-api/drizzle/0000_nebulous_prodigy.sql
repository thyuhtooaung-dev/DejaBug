CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "bugs" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"framework" varchar(40) DEFAULT 'other' NOT NULL,
	"project" varchar(120),
	"error_log" text NOT NULL,
	"solution" text NOT NULL,
	"notes" text,
	"root_cause" text NOT NULL,
	"explanation_my" text NOT NULL,
	"tags" text[] DEFAULT '{}' NOT NULL,
	"embedding" vector(768) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "bugs_framework_idx" ON "bugs" USING btree ("framework");--> statement-breakpoint
CREATE INDEX "bugs_tags_gin_idx" ON "bugs" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "bugs_embedding_hnsw_idx" ON "bugs" USING hnsw ("embedding" vector_cosine_ops);