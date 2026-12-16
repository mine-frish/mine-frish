import type { AdminPermissions, Locale, SkinRarity, UserRole } from "@/db/schema";

export interface SkinDTO {
  id: number;
  slug: string;
  name: string;
  nameRu: string;
  nameUk: string;
  rarity: SkinRarity;
  price: number;
  isWinter: boolean;
  collection: string;
}

export interface CaseItemDTO {
  id: number;
  weight: number;
  chance: number; // percentage 0..100
  skin: SkinDTO;
}

export interface CaseDTO {
  id: number;
  slug: string;
  name: string;
  nameRu: string;
  nameUk: string;
  description: string;
  descriptionRu: string;
  descriptionUk: string;
  category: string;
  price: number;
  imageUrl: string;
  imageFilter: string;
  accentColor: string;
  isWinterEvent: boolean;
  isOpen: boolean;
  isCurrentlyOpen: boolean;
  eventClosesAt: string | null;
  sortOrder: number;
  badge: string | null;
  itemsCount?: number;
  maxPrice?: number;
  topSkinSlug?: string;
}

export interface CaseDetailDTO extends CaseDTO {
  items: CaseItemDTO[];
}

export interface InventoryItemDTO {
  id: number;
  source: string;
  lockedInTradeId: number | null;
  acquiredAt: string;
  skin: SkinDTO;
}

export interface LiveDropDTO {
  id: number;
  userId: number;
  username: string;
  userRole: UserRole;
  source: "case" | "upgrade" | "battlepass";
  caseName: string | null;
  multiplier: number | null;
  createdAt: string;
  skin: SkinDTO;
}

export interface BattlePassTierDTO {
  tier: number;
  xpRequired: number;
  freeRewardType: "coins" | "skin";
  freeRewardValue: number;
  freeSkin: SkinDTO | null;
  freeClaimed: boolean;
  premiumRewardType: "coins" | "skin";
  premiumRewardValue: number;
  premiumSkin: SkinDTO | null;
  premiumClaimed: boolean;
}

export interface QuestDTO {
  key: string;
  title: Record<Locale, string>;
  xpReward: number;
  coinsReward: number;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export interface TradeItemDTO {
  id: number;
  inventoryId: number | null;
  side: "sender" | "receiver";
  skin: SkinDTO;
}

export interface TradeDTO {
  id: number;
  senderId: number;
  senderUsername: string;
  senderAvatar: string;
  senderRole: UserRole;
  receiverId: number;
  receiverUsername: string;
  receiverAvatar: string;
  receiverRole: UserRole;
  senderCoins: number;
  receiverCoins: number;
  note: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
  resolvedAt: string | null;
  items: TradeItemDTO[];
}

export interface PlayerSummaryDTO {
  id: number;
  username: string;
  role: UserRole;
  avatarSkinSlug: string;
  xp: number;
  inventoryCount: number;
  casesOpenedCount: number;
}

export interface AdminUserDTO {
  id: number;
  username: string;
  role: UserRole;
  permissions: AdminPermissions;
  balance: number;
  xp: number;
  locale: Locale;
  avatarSkinSlug: string;
  isBanned: boolean;
  casesOpenedCount: number;
  inventoryCount: number;
  createdAt: string;
}

export interface AdminPromoDTO {
  id: number;
  code: string;
  rewardType: string;
  rewardValue: number;
  maxUses: number;
  usesCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface AuditLogDTO {
  id: number;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  details: string;
  createdAt: string;
}

export interface SiteStatsDTO {
  totalUsers: number;
  totalCasesOpened: number;
  activeEvents: number;
  totalTrades: number;
}
