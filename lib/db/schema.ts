import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  jsonb,
  numeric,
  integer,
} from "drizzle-orm/pg-core";

// Organization table - security boundary
export const organization = pgTable("organization", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").references(() => organization.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

// Financial Account table - both Teller and manual accounts
export const financialAccount = pgTable(
  "financial_account",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),

    // Account metadata
    name: text("name").notNull(),
    type: text("type").notNull(),
    subtype: text("subtype"),
    currency: text("currency").notNull().default("USD"),
    lastFour: text("last_four"),
    status: text("status").notNull().default("open"),

    // Source discriminator
    accountSource: text("account_source").notNull(),

    // Teller-specific fields (null for manual accounts)
    tellerAccountId: text("teller_account_id"),
    tellerEnrollmentId: text("teller_enrollment_id"),
    tellerInstitutionId: text("teller_institution_id"),
    tellerInstitutionName: text("teller_institution_name"),

    // Manual account CSV mapping (null for Teller accounts)
    csvColumnMapping: jsonb("csv_column_mapping").$type<{
      date?: string;
      amount?: string;
      description?: string;
      category?: string;
      [key: string]: string | undefined;
    }>(),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("financial_account_org_idx").on(table.organizationId),
    index("financial_account_teller_id_idx").on(table.tellerAccountId),
    index("financial_account_teller_unique_idx").on(table.organizationId, table.tellerAccountId),
  ]
);

// CSV Upload table - audit trail for CSV uploads
export const csvUpload = pgTable(
  "csv_upload",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => financialAccount.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),

    // Upload metadata
    fileName: text("file_name").notNull(),
    rowCount: integer("row_count").notNull(),
    rowsImported: integer("rows_imported").notNull(),
    rowsSkipped: integer("rows_skipped").notNull(),

    // Column mapping used for this upload (snapshot at upload time)
    columnMapping: jsonb("column_mapping").$type<{
      date: string;
      amount: string;
      description: string;
      [key: string]: string;
    }>(),

    uploadStatus: text("upload_status").notNull(),
    errorMessage: text("error_message"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
  },
  (table) => [
    index("csv_upload_account_idx").on(table.accountId),
    index("csv_upload_user_idx").on(table.userId),
  ]
);

// Transaction table - normalized transaction data
export const transaction = pgTable(
  "transaction",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => financialAccount.id, { onDelete: "cascade" }),

    // Core transaction fields (normalized across Teller + manual)
    date: timestamp("date").notNull(),
    amount: numeric("amount", { precision: 19, scale: 4 }).notNull(),
    description: text("description").notNull(),
    status: text("status").notNull(),

    // Optional fields
    transactionType: text("transaction_type"),
    category: text("category"),
    runningBalance: numeric("running_balance", { precision: 19, scale: 4 }),

    // Source tracking
    transactionSource: text("transaction_source").notNull(),

    // Teller-specific
    tellerTransactionId: text("teller_transaction_id"),
    tellerCounterpartyName: text("teller_counterparty_name"),
    tellerCounterpartyType: text("teller_counterparty_type"),

    // Manual upload tracking
    csvUploadId: text("csv_upload_id").references(() => csvUpload.id),
    systemGeneratedUniqueHash: text("system_generated_unique_hash"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    // Query optimization
    index("transaction_org_idx").on(table.organizationId),
    index("transaction_account_idx").on(table.accountId),
    index("transaction_date_idx").on(table.date),

    // Deduplication indexes
    index("transaction_teller_unique_idx").on(table.accountId, table.tellerTransactionId),
    index("transaction_manual_unique_idx").on(table.accountId, table.systemGeneratedUniqueHash),
  ]
);

// Account Balance table - historical balance snapshots
export const accountBalance = pgTable(
  "account_balance",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => financialAccount.id, { onDelete: "cascade" }),

    // Balance fields (from Teller API)
    ledger: numeric("ledger", { precision: 19, scale: 4 }),
    available: numeric("available", { precision: 19, scale: 4 }),

    // Timestamp this balance snapshot
    balanceDate: timestamp("balance_date").notNull().defaultNow(),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("account_balance_org_idx").on(table.organizationId),
    index("account_balance_account_idx").on(table.accountId),
    index("account_balance_date_idx").on(table.balanceDate),
  ]
);

// Sync Status table - track account sync operations
export const accountSync = pgTable(
  "account_sync",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => financialAccount.id, { onDelete: "cascade" }),

    // Sync metadata
    syncType: text("sync_type").notNull(),
    syncStatus: text("sync_status").notNull(),

    // Tracking
    transactionsAdded: integer("transactions_added").default(0),
    transactionsUpdated: integer("transactions_updated").default(0),
    errorMessage: text("error_message"),

    // For Teller syncs
    tellerWebhookId: text("teller_webhook_id"),

    // For CSV uploads
    csvUploadId: text("csv_upload_id").references(() => csvUpload.id),

    syncStartedAt: timestamp("sync_started_at").notNull().defaultNow(),
    syncCompletedAt: timestamp("sync_completed_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("account_sync_account_idx").on(table.accountId),
    index("account_sync_status_idx").on(table.syncStatus),
  ]
);

// Relations for auth tables
export const userRelations = relations(user, ({ one, many }) => ({
  organization: one(organization, {
    fields: [user.organizationId],
    references: [organization.id],
  }),
  sessions: many(session),
  accounts: many(account),
  csvUploads: many(csvUpload),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

// Relations for financial tables
export const organizationRelations = relations(organization, ({ many }) => ({
  users: many(user),
  financialAccounts: many(financialAccount),
  transactions: many(transaction),
  accountBalances: many(accountBalance),
  accountSyncs: many(accountSync),
  csvUploads: many(csvUpload),
}));

export const financialAccountRelations = relations(financialAccount, ({ one, many }) => ({
  organization: one(organization, {
    fields: [financialAccount.organizationId],
    references: [organization.id],
  }),
  transactions: many(transaction),
  balances: many(accountBalance),
  syncs: many(accountSync),
  csvUploads: many(csvUpload),
}));

export const transactionRelations = relations(transaction, ({ one }) => ({
  organization: one(organization, {
    fields: [transaction.organizationId],
    references: [organization.id],
  }),
  account: one(financialAccount, {
    fields: [transaction.accountId],
    references: [financialAccount.id],
  }),
  csvUpload: one(csvUpload, {
    fields: [transaction.csvUploadId],
    references: [csvUpload.id],
  }),
}));

export const accountBalanceRelations = relations(accountBalance, ({ one }) => ({
  organization: one(organization, {
    fields: [accountBalance.organizationId],
    references: [organization.id],
  }),
  account: one(financialAccount, {
    fields: [accountBalance.accountId],
    references: [financialAccount.id],
  }),
}));

export const accountSyncRelations = relations(accountSync, ({ one }) => ({
  organization: one(organization, {
    fields: [accountSync.organizationId],
    references: [organization.id],
  }),
  account: one(financialAccount, {
    fields: [accountSync.accountId],
    references: [financialAccount.id],
  }),
  csvUpload: one(csvUpload, {
    fields: [accountSync.csvUploadId],
    references: [csvUpload.id],
  }),
}));

export const csvUploadRelations = relations(csvUpload, ({ one, many }) => ({
  organization: one(organization, {
    fields: [csvUpload.organizationId],
    references: [organization.id],
  }),
  account: one(financialAccount, {
    fields: [csvUpload.accountId],
    references: [financialAccount.id],
  }),
  user: one(user, {
    fields: [csvUpload.userId],
    references: [user.id],
  }),
  transactions: many(transaction),
  syncs: many(accountSync),
}));
