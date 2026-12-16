import "dotenv/config";
import { pool } from "./index";
import { ensureSeeded } from "./seed-core";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  username text NOT NULL UNIQUE,
  username_lower text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user',
  permissions jsonb NOT NULL DEFAULT '{"can_manage_cases": false, "can_edit_balance": false, "can_manage_promos": false, "can_view_logs": false, "can_manage_users": false}',
  balance integer NOT NULL DEFAULT 5000,
  xp integer NOT NULL DEFAULT 0,
  battle_pass_premium boolean NOT NULL DEFAULT false,
  locale text NOT NULL DEFAULT 'ru',
  avatar_skin_slug text NOT NULL DEFAULT 'frozen-steve',
  is_banned boolean NOT NULL DEFAULT false,
  cases_opened_count integer NOT NULL DEFAULT 0,
  upgrades_attempted_count integer NOT NULL DEFAULT 0,
  upgrades_won_count integer NOT NULL DEFAULT 0,
  trades_completed_count integer NOT NULL DEFAULT 0,
  last_daily_claim_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  id serial PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamp NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS skins (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  name_ru text NOT NULL,
  name_uk text NOT NULL,
  rarity text NOT NULL,
  price integer NOT NULL,
  is_winter boolean NOT NULL DEFAULT false,
  collection text NOT NULL DEFAULT 'Winter 2026',
  description text NOT NULL DEFAULT '',
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cases (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  name_ru text NOT NULL,
  name_uk text NOT NULL,
  description text NOT NULL DEFAULT '',
  description_ru text NOT NULL DEFAULT '',
  description_uk text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'classic',
  price integer NOT NULL,
  image_url text NOT NULL,
  image_filter text NOT NULL DEFAULT '',
  accent_color text NOT NULL DEFAULT '#38BDF8',
  is_winter_event boolean NOT NULL DEFAULT false,
  is_open boolean NOT NULL DEFAULT true,
  event_closes_at timestamp,
  sort_order integer NOT NULL DEFAULT 0,
  badge text
);
CREATE TABLE IF NOT EXISTS case_items (
  id serial PRIMARY KEY,
  case_id integer NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  skin_id integer NOT NULL REFERENCES skins(id) ON DELETE CASCADE,
  weight integer NOT NULL,
  UNIQUE(case_id,skin_id)
);
CREATE TABLE IF NOT EXISTS user_inventory (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skin_id integer NOT NULL REFERENCES skins(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'case',
  locked_in_trade_id integer,
  acquired_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS live_drops (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  username text NOT NULL,
  user_role text NOT NULL DEFAULT 'user',
  skin_id integer NOT NULL REFERENCES skins(id) ON DELETE CASCADE,
  source text NOT NULL,
  case_name text,
  multiplier real,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS battle_pass_tiers (
  tier integer PRIMARY KEY,
  xp_required integer NOT NULL,
  free_reward_type text NOT NULL,
  free_reward_value integer NOT NULL,
  premium_reward_type text NOT NULL,
  premium_reward_value integer NOT NULL
);
CREATE TABLE IF NOT EXISTS battle_pass_claims (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier integer NOT NULL,
  track text NOT NULL,
  claimed_at timestamp NOT NULL DEFAULT now(),
  UNIQUE(user_id,tier,track)
);
CREATE TABLE IF NOT EXISTS quest_claims (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quest_key text NOT NULL,
  claimed_at timestamp NOT NULL DEFAULT now(),
  UNIQUE(user_id,quest_key)
);
CREATE TABLE IF NOT EXISTS trades (
  id serial PRIMARY KEY,
  sender_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_coins integer NOT NULL DEFAULT 0,
  receiver_coins integer NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp NOT NULL DEFAULT now(),
  resolved_at timestamp
);
CREATE TABLE IF NOT EXISTS trade_items (
  id serial PRIMARY KEY,
  trade_id integer NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
  inventory_id integer REFERENCES user_inventory(id) ON DELETE SET NULL,
  skin_id integer NOT NULL REFERENCES skins(id) ON DELETE CASCADE,
  side text NOT NULL
);
CREATE TABLE IF NOT EXISTS promo_codes (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  reward_type text NOT NULL DEFAULT 'coins',
  reward_value integer NOT NULL DEFAULT 0,
  max_uses integer NOT NULL DEFAULT 100,
  uses_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  is_secret boolean NOT NULL DEFAULT false,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS promo_redemptions (
  id serial PRIMARY KEY,
  promo_id integer NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  redeemed_at timestamp NOT NULL DEFAULT now(),
  UNIQUE(promo_id,user_id)
);
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id serial PRIMARY KEY,
  actor_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_username text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  target_label text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  created_at timestamp NOT NULL DEFAULT now()
);
`;

// Запускається перед збіркою: створює таблиці в хмарній базі й наповнює її один раз.
async function main() {
  await pool.query(SCHEMA);
  await ensureSeeded();
  console.log("Database ready");
  await pool.end();
}

main().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
