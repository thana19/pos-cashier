import {
  sqliteTable,
  text,
  real,
  integer,
} from "drizzle-orm/sqlite-core"
import { sql } from "drizzle-orm"

// ─── BetterAuth tables ────────────────────────────────────────────────────────

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
})

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
})

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp" }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
})

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
})

// ─── Shops ────────────────────────────────────────────────────────────────────

export const shops = sqliteTable("shops", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  taxId: text("tax_id"),
  address: text("address"),
  phone: text("phone"),
  logoUrl: text("logo_url"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
})

export const usersShops = sqliteTable("users_shops", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  shopId: text("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  roleId: text("role_id"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
})

// ─── Products & Inventory ─────────────────────────────────────────────────────

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  name: text("name").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
})

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  barcode: text("barcode"),
  name: text("name").notNull(),
  categoryId: text("category_id"),
  unitPrice: real("unit_price").notNull().default(0),
  unitCostAvg: real("unit_cost_avg").default(0),
  imageUrl: text("image_url"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
})

export const stockLevels = sqliteTable("stock_levels", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  productId: text("product_id").notNull(),
  qty: real("qty").notNull().default(0),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
})

export const stockMovements = sqliteTable("stock_movements", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  productId: text("product_id").notNull(),
  type: text("type").notNull(),
  qty: real("qty").notNull(),
  unitCost: real("unit_cost"),
  refId: text("ref_id"),
  note: text("note"),
  createdBy: text("created_by"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
})

export const tables = sqliteTable("tables", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  name: text("name").notNull(),
  seats: integer("seats"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
})

export const members = sqliteTable("members", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
})

export const paymentAccounts = sqliteTable("payment_accounts", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  bankName: text("bank_name").notNull(),
  accountName: text("account_name").notNull(),
  accountNo: text("account_no").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
})

// ─── Sales (POS) ──────────────────────────────────────────────────────────────

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  shopId: text("shop_id").notNull(),
  tableId: text("table_id"),
  memberId: text("member_id"),
  orderType: text("order_type").notNull().default("retail"),
  status: text("status").notNull().default("open"),
  subtotal: real("subtotal").notNull().default(0),
  discountAmount: real("discount_amount").notNull().default(0),
  taxAmount: real("tax_amount").notNull().default(0),
  totalAmount: real("total_amount").notNull().default(0),
  note: text("note"),
  createdBy: text("created_by"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
})

export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  productId: text("product_id").notNull(),
  qty: real("qty").notNull().default(1),
  unitPrice: real("unit_price").notNull().default(0),
  discount: real("discount").notNull().default(0),
  total: real("total").notNull().default(0),
  note: text("note"),
})

export const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  shopId: text("shop_id").notNull(),
  method: text("method").notNull(),
  amount: real("amount").notNull(),
  tendered: real("tendered"),
  changeAmount: real("change_amount"),
  ref: text("ref"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
})
