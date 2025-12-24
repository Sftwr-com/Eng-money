CREATE TABLE "account_balance" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"account_id" text NOT NULL,
	"ledger" numeric(19, 4),
	"available" numeric(19, 4),
	"balance_date" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account_sync" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"account_id" text NOT NULL,
	"sync_type" text NOT NULL,
	"sync_status" text NOT NULL,
	"transactions_added" integer DEFAULT 0,
	"transactions_updated" integer DEFAULT 0,
	"error_message" text,
	"teller_webhook_id" text,
	"csv_upload_id" text,
	"sync_started_at" timestamp DEFAULT now() NOT NULL,
	"sync_completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "csv_upload" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"account_id" text NOT NULL,
	"user_id" text,
	"file_name" text NOT NULL,
	"row_count" integer NOT NULL,
	"rows_imported" integer NOT NULL,
	"rows_skipped" integer NOT NULL,
	"column_mapping" jsonb,
	"upload_status" text NOT NULL,
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "financial_account" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"subtype" text,
	"currency" text DEFAULT 'USD' NOT NULL,
	"last_four" text,
	"status" text DEFAULT 'open' NOT NULL,
	"account_source" text NOT NULL,
	"teller_account_id" text,
	"teller_enrollment_id" text,
	"teller_institution_id" text,
	"teller_institution_name" text,
	"csv_column_mapping" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"account_id" text NOT NULL,
	"date" timestamp NOT NULL,
	"amount" numeric(19, 4) NOT NULL,
	"description" text NOT NULL,
	"status" text NOT NULL,
	"transaction_type" text,
	"category" text,
	"running_balance" numeric(19, 4),
	"transaction_source" text NOT NULL,
	"teller_transaction_id" text,
	"teller_counterparty_name" text,
	"teller_counterparty_type" text,
	"csv_upload_id" text,
	"system_generated_unique_hash" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "organization_id" text;--> statement-breakpoint
ALTER TABLE "account_balance" ADD CONSTRAINT "account_balance_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_balance" ADD CONSTRAINT "account_balance_account_id_financial_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."financial_account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_sync" ADD CONSTRAINT "account_sync_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_sync" ADD CONSTRAINT "account_sync_account_id_financial_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."financial_account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_sync" ADD CONSTRAINT "account_sync_csv_upload_id_csv_upload_id_fk" FOREIGN KEY ("csv_upload_id") REFERENCES "public"."csv_upload"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "csv_upload" ADD CONSTRAINT "csv_upload_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "csv_upload" ADD CONSTRAINT "csv_upload_account_id_financial_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."financial_account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "csv_upload" ADD CONSTRAINT "csv_upload_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_account" ADD CONSTRAINT "financial_account_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_account_id_financial_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."financial_account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_csv_upload_id_csv_upload_id_fk" FOREIGN KEY ("csv_upload_id") REFERENCES "public"."csv_upload"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_balance_org_idx" ON "account_balance" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "account_balance_account_idx" ON "account_balance" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "account_balance_date_idx" ON "account_balance" USING btree ("balance_date");--> statement-breakpoint
CREATE INDEX "account_sync_account_idx" ON "account_sync" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "account_sync_status_idx" ON "account_sync" USING btree ("sync_status");--> statement-breakpoint
CREATE INDEX "csv_upload_account_idx" ON "csv_upload" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "csv_upload_user_idx" ON "csv_upload" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "financial_account_org_idx" ON "financial_account" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "financial_account_teller_id_idx" ON "financial_account" USING btree ("teller_account_id");--> statement-breakpoint
CREATE INDEX "financial_account_teller_unique_idx" ON "financial_account" USING btree ("organization_id","teller_account_id");--> statement-breakpoint
CREATE INDEX "transaction_org_idx" ON "transaction" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "transaction_account_idx" ON "transaction" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "transaction_date_idx" ON "transaction" USING btree ("date");--> statement-breakpoint
CREATE INDEX "transaction_teller_unique_idx" ON "transaction" USING btree ("account_id","teller_transaction_id");--> statement-breakpoint
CREATE INDEX "transaction_manual_unique_idx" ON "transaction" USING btree ("account_id","system_generated_unique_hash");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;