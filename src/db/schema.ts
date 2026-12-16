import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export interface AdminPermissions {
  can_manage_cases: boolean;
  can_edit_balance: boolean;
  can_manage_promos: boolean;
  can_view_logs: boolean;
  can_manage_users: boolean;
}

export const DEFAULT_PERMISSIONS: AdminPermissions = {
  can_manage_cases: false,
  can_edit_balance: false,
  can_manage_promos: false,
  can_view_logs: false,
  can_manage_users: false,
};

export const OWNER_PERMISSIONS: AdminPermissions = {
  can_manage_cases: true,
  can_edit_balance: true,
  can_manage_promos: true,
  can_view_logs: true,
  can_manage_users: true,
};

export type UserRole = "user" | "admin" | "owner";
export type Locale = "en" | "ru" | "uk";
export type SkinRarity =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  usernameLower: text("username_lower").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<UserRole>().notNull().default("user"),
  permissions: jsonb("permissions")
    .$type<AdminPermissions>()
    .notNull()
    .default(DEFAULT_PERMISSIONS),
  balance: integer("balance").notNull().default(5000),
  xp: integer("xp").notNull().default(0),
  battlePassPremium: boolean("battle_pass_premium").notNull().default(false),
  locale: text("locale").$type<Locale>().notNull().default("ru"),
  avatarSkinSlug: text("avatar_skin_slug").notNull().default("frozen-steve"),
  isBanned: boolean("is_banned").notNull().default(false),
  casesOpenedCount: integer("cases_opened_count").notNull().default(0),
  upgradesAttemptedCount: integer("upgrades_attempted_count").notNull().default(0),
  upgradesWonCount: integer("upgrades_won_count").notNull().default(0),
  tradesCompletedCount: integer("trades_completed_count").notNull().default(0),
  lastDailyClaimAt: timestamp("last_daily_claim_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const skins = pgTable("skins", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameRu: text("name_ru").notNull(),
  nameUk: text("name_uk").notNull(),
  rarity: text("rarity").$type<SkinRarity>().notNull(),
  price: integer("price").notNull(),
  isWinter: boolean("is_winter").notNull().default(false),
  collection: text("collection").notNull().default("Winter 2026"),
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const cases = pgTable("cases", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameRu: text("name_ru").notNull(),
  nameUk: text("name_uk").notNull(),
  description: text("description").notNull().default(""),
  descriptionRu: text("description_ru").notNull().default(""),
  descriptionUk: text("description_uk").notNull().default(""),
  category: text("category").notNull().default("classic"),
  price: integer("price").notNull(),
  imageUrl: text("image_url").notNull(),
  imageFilter: text("image_filter").notNull().default(""),
  accentColor: text("accent_color").notNull().default("#38BDF8"),
  isWinterEvent: boolean("is_winter_event").notNull().default(false),
  isOpen: boolean("is_open").notNull().default(true),
  eventClosesAt: timestamp("event_closes_at"),
  sortOrder: integer("sort_order").notNull().default(0),
  badge: text("badge"),
});

export const caseItems = pgTable(
  "case_items",
  {
    id: serial("id").primaryKey(),
    caseId: integer("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    skinId: integer("skin_id")
      .notNull()
      .references(() => skins.id, { onDelete: "cascade" }),
    weight: integer("weight").notNull(),
  },
  (table) => [uniqueIndex("case_items_case_skin_idx").on(table.caseId, table.skinId)]
);

export const userInventory = pgTable("user_inventory", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  skinId: integer("skin_id")
    .notNull()
    .references(() => skins.id, { onDelete: "cascade" }),
  source: text("source").notNull().default("case"),
  lockedInTradeId: integer("locked_in_trade_id"),
  acquiredAt: timestamp("acquired_at").notNull().defaultNow(),
});

export const liveDrops = pgTable("live_drops", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  userRole: text("user_role").$type<UserRole>().notNull().default("user"),
  skinId: integer("skin_id")
    .notNull()
    .references(() => skins.id, { onDelete: "cascade" }),
  source: text("source").notNull(), // 'case' | 'upgrade' | 'battlepass'
  caseName: text("case_name"),
  multiplier: real("multiplier"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const battlePassTiers = pgTable("battle_pass_tiers", {
  tier: integer("tier").primaryKey(),
  xpRequired: integer("xp_required").notNull(),
  freeRewardType: text("free_reward_type").notNull(), // 'coins' | 'skin'
  freeRewardValue: integer("free_reward_value").notNull(),
  premiumRewardType: text("premium_reward_type").notNull(), // 'coins' | 'skin'
  premiumRewardValue: integer("premium_reward_value").notNull(),
});

export const battlePassClaims = pgTable(
  "battle_pass_claims",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tier: integer("tier").notNull(),
    track: text("track").notNull(), // 'free' | 'premium'
    claimedAt: timestamp("claimed_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("bp_claims_user_tier_track_idx").on(
      table.userId,
      table.tier,
      table.track
    ),
  ]
);

export const questClaims = pgTable(
  "quest_claims",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questKey: text("quest_key").notNull(),
    claimedAt: timestamp("claimed_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("quest_claims_user_key_idx").on(table.userId, table.questKey)]
);

export const trades = pgTable("trades", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  receiverId: integer("receiver_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  senderCoins: integer("sender_coins").notNull().default(0),
  receiverCoins: integer("receiver_coins").notNull().default(0),
  note: text("note").notNull().default(""),
  status: text("status").notNull().default("pending"), // 'pending' | 'accepted' | 'declined' | 'cancelled'
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const tradeItems = pgTable("trade_items", {
  id: serial("id").primaryKey(),
  tradeId: integer("trade_id")
    .notNull()
    .references(() => trades.id, { onDelete: "cascade" }),
  inventoryId: integer("inventory_id").references(() => userInventory.id, {
    onDelete: "set null",
  }),
  skinId: integer("skin_id")
    .notNull()
    .references(() => skins.id, { onDelete: "cascade" }),
  side: text("side").notNull(), // 'sender' | 'receiver'
});

export const promoCodes = pgTable("promo_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  rewardType: text("reward_type").notNull().default("coins"), // 'coins' | 'owner'
  rewardValue: integer("reward_value").notNull().default(0),
  maxUses: integer("max_uses").notNull().default(100),
  usesCount: integer("uses_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  isSecret: boolean("is_secret").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const promoRedemptions = pgTable(
  "promo_redemptions",
  {
    id: serial("id").primaryKey(),
    promoId: integer("promo_id")
      .notNull()
      .references(() => promoCodes.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redeemedAt: timestamp("redeemed_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("promo_redemptions_promo_user_idx").on(table.promoId, table.userId),
  ]
);

export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: serial("id").primaryKey(),
  actorId: integer("actor_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  actorUsername: text("actor_username").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  targetLabel: text("target_label").notNull().default(""),
  details: text("details").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
