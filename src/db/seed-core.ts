import { db } from "./index";
import {
  battlePassTiers,
  caseItems,
  cases,
  liveDrops,
  promoCodes,
  skins,
  userInventory,
  users,
  type SkinRarity,
} from "./schema";
import { count, eq } from "drizzle-orm";
import crypto from "crypto";

function quickHash(pw: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pw, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

const SEED_SKINS: Array<{
  slug: string;
  name: string;
  nameRu: string;
  nameUk: string;
  rarity: SkinRarity;
  price: number;
  isWinter: boolean;
  collection: string;
}> = [
  { slug: "snow-scout", name: "Snow Scout", nameRu: "Снежный разведчик", nameUk: "Сніговий розвідник", rarity: "common", price: 120, isWinter: true, collection: "Winter 2026" },
  { slug: "coal-miner", name: "Coal Miner", nameRu: "Угольный шахтёр", nameUk: "Вугільний шахтар", rarity: "common", price: 140, isWinter: false, collection: "Classic Mine" },
  { slug: "pine-ranger", name: "Pine Ranger", nameRu: "Хвойный рейнджер", nameUk: "Хвойний рейнджер", rarity: "common", price: 165, isWinter: true, collection: "Winter 2026" },
  { slug: "frozen-steve", name: "Frozen Steve", nameRu: "Ледяной Стив", nameUk: "Крижаний Стів", rarity: "common", price: 190, isWinter: true, collection: "Winter 2026" },

  { slug: "ice-fisher", name: "Ice Fisher", nameRu: "Зимний рыбак", nameUk: "Зимовий рибалка", rarity: "uncommon", price: 290, isWinter: true, collection: "Winter 2026" },
  { slug: "gingerbread-guard", name: "Gingerbread Guard", nameRu: "Пряничный страж", nameUk: "Пряниковий страж", rarity: "uncommon", price: 360, isWinter: true, collection: "Winter 2026" },
  { slug: "candy-rogue", name: "Candy Rogue", nameRu: "Карамельный разбойник", nameUk: "Карамельний розбійник", rarity: "uncommon", price: 420, isWinter: true, collection: "Winter 2026" },
  { slug: "iron-golem-jr", name: "Iron Golem Jr.", nameRu: "Железный голем", nameUk: "Залізний голем", rarity: "uncommon", price: 490, isWinter: false, collection: "Classic Mine" },

  { slug: "snow-ninja", name: "Snow Ninja", nameRu: "Снежный ниндзя", nameUk: "Сніговий ніндзя", rarity: "rare", price: 780, isWinter: true, collection: "Winter 2026" },
  { slug: "arctic-fox", name: "Arctic Fox", nameRu: "Полярный лис", nameUk: "Полярний лис", rarity: "rare", price: 920, isWinter: true, collection: "Winter 2026" },
  { slug: "santa-creeper", name: "Santa Creeper", nameRu: "Санта Крипер", nameUk: "Санта Кріпер", rarity: "rare", price: 1150, isWinter: true, collection: "Winter 2026" },
  { slug: "yeti-warrior", name: "Yeti Warrior", nameRu: "Йети-воин", nameUk: "Єті-воїн", rarity: "rare", price: 1380, isWinter: true, collection: "Winter 2026" },
  { slug: "emerald-warden", name: "Emerald Warden", nameRu: "Изумрудный страж", nameUk: "Смарагдовий страж", rarity: "rare", price: 1550, isWinter: false, collection: "Citadel" },

  { slug: "glacier-knight", name: "Glacier Knight", nameRu: "Рыцарь ледника", nameUk: "Лицар льодовика", rarity: "epic", price: 2400, isWinter: true, collection: "Winter 2026" },
  { slug: "polar-mage", name: "Polar Mage", nameRu: "Полярный маг", nameUk: "Полярний маг", rarity: "epic", price: 2950, isWinter: true, collection: "Winter 2026" },
  { slug: "diamond-paladin", name: "Diamond Paladin", nameRu: "Алмазный паладин", nameUk: "Діамантовий паладин", rarity: "epic", price: 3600, isWinter: false, collection: "Classic Mine" },
  { slug: "crystal-witch", name: "Crystal Witch", nameRu: "Кристальная ведьма", nameUk: "Кришталева відьма", rarity: "epic", price: 4200, isWinter: true, collection: "Aurora" },
  { slug: "nether-frost", name: "Nether Frost", nameRu: "Незер-мороз", nameUk: "Незер-мороз", rarity: "epic", price: 4800, isWinter: true, collection: "Nether" },

  { slug: "aurora-archer", name: "Aurora Archer", nameRu: "Лучник Авроры", nameUk: "Лучник Аврори", rarity: "legendary", price: 7800, isWinter: true, collection: "Aurora" },
  { slug: "blizzard-golem", name: "Blizzard Golem", nameRu: "Голем вьюги", nameUk: "Голем хуртовини", rarity: "legendary", price: 9600, isWinter: true, collection: "Winter 2026" },
  { slug: "obsidian-ender", name: "Obsidian Ender", nameRu: "Обсидиановый Эндер", nameUk: "Обсидіановий Ендер", rarity: "legendary", price: 11800, isWinter: false, collection: "Ender Void" },
  { slug: "ice-phoenix", name: "Ice Phoenix", nameRu: "Ледяной феникс", nameUk: "Крижаний фенікс", rarity: "legendary", price: 14500, isWinter: true, collection: "Winter 2026" },

  { slug: "frostbite-king", name: "Frostbite King", nameRu: "Король мороза", nameUk: "Король морозу", rarity: "mythic", price: 28000, isWinter: true, collection: "Winter 2026" },
  { slug: "winter-sovereign", name: "Winter Sovereign", nameRu: "Владыка зимы", nameUk: "Володар зими", rarity: "mythic", price: 45000, isWinter: true, collection: "Winter 2026" },
];

interface SeedCase {
  slug: string;
  name: string;
  nameRu: string;
  nameUk: string;
  description: string;
  descriptionRu: string;
  descriptionUk: string;
  category: "winter_event" | "classic" | "mythic";
  price: number;
  imageUrl: string;
  imageFilter?: string;
  accentColor: string;
  isWinterEvent: boolean;
  isOpen: boolean;
  initialEventMinutes?: number;
  sortOrder: number;
  badge: string | null;
  items: Array<[string, number]>;
}

const SEED_CASES: SeedCase[] = [
  {
    slug: "blizzard-vault",
    name: "Blizzard Vault",
    nameRu: "Хранилище вьюги",
    nameUk: "Сховище хуртовини",
    description: "Limited winter storm crate packed with Arctic & Frostbite 3D skins.",
    descriptionRu: "Лимитированный кейс вьюги с арктическими 3D скинами.",
    descriptionUk: "Лімітований кейс хуртовини з арктичними 3D скінами.",
    category: "winter_event",
    price: 450,
    imageUrl: "/images/case-blizzard.png",
    accentColor: "#38BDF8",
    isWinterEvent: true,
    isOpen: true,
    initialEventMinutes: 58,
    sortOrder: 1,
    badge: "EVENT",
    items: [
      ["snow-scout", 28],
      ["frozen-steve", 24],
      ["ice-fisher", 18],
      ["snow-ninja", 12],
      ["arctic-fox", 8],
      ["glacier-knight", 5],
      ["blizzard-golem", 3],
      ["frostbite-king", 1],
    ],
  },
  {
    slug: "santas-crate",
    name: "Santa's Crate",
    nameRu: "Ящик Санты",
    nameUk: "Скриня Санти",
    description: "Festive crimson winter crate bursting with sweet holiday surprises.",
    descriptionRu: "Праздничный зимний кейс с новогодними скинами и бонусами.",
    descriptionUk: "Святковий зимовий кейс із новорічними скінами та бонусами.",
    category: "winter_event",
    price: 650,
    imageUrl: "/images/case-santa.png",
    accentColor: "#F43F5E",
    isWinterEvent: true,
    isOpen: true,
    initialEventMinutes: 58,
    sortOrder: 2,
    badge: "HOT",
    items: [
      ["pine-ranger", 22],
      ["gingerbread-guard", 22],
      ["candy-rogue", 20],
      ["santa-creeper", 16],
      ["arctic-fox", 9],
      ["polar-mage", 6],
      ["ice-phoenix", 3],
      ["frostbite-king", 1],
    ],
  },
  {
    slug: "frost-king-chest",
    name: "Frost King Chest",
    nameRu: "Сундук Короля Мороза",
    nameUk: "Скриня Короля Морозу",
    description: "Royal gold-and-sapphire event vault containing the Winter Sovereign.",
    descriptionRu: "Королевский ивент-сундук с шансом на Владыку Зимы.",
    descriptionUk: "Королівська івент-скриня з шансом на Володаря Зими.",
    category: "winter_event",
    price: 2200,
    imageUrl: "/images/case-frostking.png",
    accentColor: "#FBBF24",
    isWinterEvent: true,
    isOpen: false, // Closed until admin opens for 1 hour!
    sortOrder: 3,
    badge: "EVENT",
    items: [
      ["snow-ninja", 24],
      ["yeti-warrior", 22],
      ["glacier-knight", 18],
      ["polar-mage", 14],
      ["aurora-archer", 9],
      ["blizzard-golem", 6],
      ["ice-phoenix", 4],
      ["frostbite-king", 2],
      ["winter-sovereign", 1],
    ],
  },
  {
    slug: "aurora-borealis",
    name: "Aurora Box",
    nameRu: "Шкатулка Авроры",
    nameUk: "Скринька Аврори",
    description: "Iridescent northern lights crate unlocked during midnight winter events.",
    descriptionRu: "Сияющий кейс северного сияния, открываемый на зимних ивентах.",
    descriptionUk: "Сяючий кейс північного сяйва, що відкривається на зимових івентах.",
    category: "winter_event",
    price: 1200,
    imageUrl: "/images/case-aurora.png",
    accentColor: "#A78BFA",
    isWinterEvent: true,
    isOpen: false,
    sortOrder: 4,
    badge: "NEW",
    items: [
      ["candy-rogue", 22],
      ["arctic-fox", 20],
      ["santa-creeper", 16],
      ["polar-mage", 14],
      ["crystal-witch", 12],
      ["aurora-archer", 9],
      ["ice-phoenix", 5],
      ["winter-sovereign", 1],
    ],
  },
  {
    slug: "glacier-core",
    name: "Glacier Core",
    nameRu: "Ядро ледника",
    nameUk: "Ядро льодовика",
    description: "Deep-freeze event chest glowing with pure sapphire crystal energy.",
    descriptionRu: "Глубоко замороженный ивент-кейс с энергией чистого льда.",
    descriptionUk: "Глибоко заморожений івент-кейс з енергією чистого льоду.",
    category: "winter_event",
    price: 3500,
    imageUrl: "/images/case-blizzard.png",
    imageFilter: "hue-rotate(38deg) saturate(1.35) brightness(1.06)",
    accentColor: "#60A5FA",
    isWinterEvent: true,
    isOpen: false,
    sortOrder: 5,
    badge: "EVENT",
    items: [
      ["yeti-warrior", 20],
      ["glacier-knight", 20],
      ["diamond-paladin", 18],
      ["crystal-witch", 15],
      ["blizzard-golem", 12],
      ["ice-phoenix", 8],
      ["frostbite-king", 5],
      ["winter-sovereign", 2],
    ],
  },
  {
    slug: "starter-snow",
    name: "Starter Snow",
    nameRu: "Стартовый снег",
    nameUk: "Стартовий сніг",
    description: "Friendly oak-and-snow adventurer chest ideal for warming up.",
    descriptionRu: "Доступный кейс первооткрывателя для быстрого старта.",
    descriptionUk: "Доступний кейс першовідкривача для швидкого старту.",
    category: "classic",
    price: 180,
    imageUrl: "/images/case-starter.png",
    accentColor: "#94A3B8",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 6,
    badge: "NEW",
    items: [
      ["snow-scout", 30],
      ["coal-miner", 26],
      ["pine-ranger", 18],
      ["frozen-steve", 12],
      ["ice-fisher", 8],
      ["gingerbread-guard", 4],
      ["snow-ninja", 2],
    ],
  },
  {
    slug: "diamond-mine",
    name: "Diamond Mine",
    nameRu: "Алмазная шахта",
    nameUk: "Діамантова шахта",
    description: "Classic Minecraft diamond-encrusted chest with crisp icy drops.",
    descriptionRu: "Классический алмазный кейс с яркими ледяными скинами.",
    descriptionUk: "Класичний діамантовий кейс із яскравими крижаними скінами.",
    category: "classic",
    price: 550,
    imageUrl: "/images/case-diamond.png",
    accentColor: "#22D3EE",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 7,
    badge: "HOT",
    items: [
      ["coal-miner", 20],
      ["frozen-steve", 18],
      ["iron-golem-jr", 18],
      ["snow-ninja", 15],
      ["yeti-warrior", 12],
      ["glacier-knight", 9],
      ["diamond-paladin", 6],
      ["ice-phoenix", 2],
    ],
  },
  {
    slug: "emerald-citadel",
    name: "Emerald Citadel",
    nameRu: "Изумрудная цитадель",
    nameUk: "Смарагдова цитадель",
    description: "Ancient frosted fortress crate forged with shimmering emeralds.",
    descriptionRu: "Древний кейс изумрудной крепости, покрытый зимним инеем.",
    descriptionUk: "Стародавній кейс смарагдової фортеці, вкритий зимовим інеєм.",
    category: "classic",
    price: 750,
    imageUrl: "/images/case-emerald.png",
    accentColor: "#34D399",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 8,
    badge: null,
    items: [
      ["pine-ranger", 18],
      ["ice-fisher", 16],
      ["iron-golem-jr", 16],
      ["santa-creeper", 16],
      ["emerald-warden", 16],
      ["diamond-paladin", 10],
      ["aurora-archer", 6],
      ["frostbite-king", 1],
    ],
  },
  {
    slug: "nether-core",
    name: "Nether Core",
    nameRu: "Ядро Незера",
    nameUk: "Ядро Незеру",
    description: "Fire meets frostbite inside this volatile volcanic obsidian chest.",
    descriptionRu: "Огонь встречается с морозом в этом вулканическом кейсе.",
    descriptionUk: "Вогонь зустрічається з морозом у цьому вулканічному кейсі.",
    category: "classic",
    price: 1100,
    imageUrl: "/images/case-nether.png",
    accentColor: "#FB923C",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 9,
    badge: "HOT",
    items: [
      ["coal-miner", 14],
      ["candy-rogue", 18],
      ["yeti-warrior", 18],
      ["emerald-warden", 16],
      ["nether-frost", 16],
      ["crystal-witch", 10],
      ["obsidian-ender", 6],
      ["winter-sovereign", 1],
    ],
  },
  {
    slug: "ender-void",
    name: "Ender Void",
    nameRu: "Пустота Энда",
    nameUk: "Порожнеча Енду",
    description: "Mystical plasma-sealed Ender chest packed with Epic & Legendary loot.",
    descriptionRu: "Мистический сундук Энда с эпическими и легендарными скинами.",
    descriptionUk: "Містична скриня Енду з епічними та легендарними скінами.",
    category: "mythic",
    price: 1850,
    imageUrl: "/images/case-ender.png",
    accentColor: "#C084FC",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 10,
    badge: "MYTHIC",
    items: [
      ["snow-ninja", 14],
      ["emerald-warden", 16],
      ["polar-mage", 18],
      ["crystal-witch", 18],
      ["nether-frost", 14],
      ["obsidian-ender", 12],
      ["aurora-archer", 6],
      ["winter-sovereign", 2],
    ],
  },
  {
    slug: "crystal-cavern",
    name: "Crystal Cavern",
    nameRu: "Кристальная пещера",
    nameUk: "Кришталева печера",
    description: "Rose-quartz prism vault designed for high-tier skin hunters.",
    descriptionRu: "Розово-кристальное хранилище для охотников за редкими скинами.",
    descriptionUk: "Рожево-кришталеве сховище для мисливців за рідкісними скінами.",
    category: "mythic",
    price: 2900,
    imageUrl: "/images/case-diamond.png",
    imageFilter: "hue-rotate(115deg) saturate(1.4)",
    accentColor: "#F472B6",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 11,
    badge: "MYTHIC",
    items: [
      ["glacier-knight", 18],
      ["diamond-paladin", 18],
      ["crystal-witch", 18],
      ["aurora-archer", 16],
      ["blizzard-golem", 14],
      ["ice-phoenix", 10],
      ["frostbite-king", 4],
      ["winter-sovereign", 2],
    ],
  },
  {
    slug: "sovereign-treasury",
    name: "Sovereign Treasury",
    nameRu: "Казна Владыки",
    nameUk: "Скарбниця Володаря",
    description: "The pinnacle Mine Frish vault. Guaranteed Epic or better every spin.",
    descriptionRu: "Вершина Mine Frish. Гарантированно Эпический скин или выше!",
    descriptionUk: "Вершина Mine Frish. Гарантовано Епічний скін або вище!",
    category: "mythic",
    price: 5500,
    imageUrl: "/images/case-frostking.png",
    imageFilter: "hue-rotate(-14deg) saturate(1.3) contrast(1.06)",
    accentColor: "#FBBF24",
    isWinterEvent: false,
    isOpen: true,
    sortOrder: 12,
    badge: "MYTHIC",
    items: [
      ["polar-mage", 16],
      ["diamond-paladin", 16],
      ["nether-frost", 16],
      ["aurora-archer", 16],
      ["blizzard-golem", 13],
      ["obsidian-ender", 10],
      ["ice-phoenix", 7],
      ["frostbite-king", 4],
      ["winter-sovereign", 2],
    ],
  },
];

let seedPromise: Promise<void> | null = null;

export async function runSeed(): Promise<void> {
  // 1. Skins
  for (const s of SEED_SKINS) {
    await db
      .insert(skins)
      .values(s)
      .onConflictDoNothing({ target: skins.slug });
  }

  const allSkins = await db.select().from(skins);
  const skinBySlug = new Map(allSkins.map((s) => [s.slug, s]));

  // 2. Cases & Case Items
  for (const c of SEED_CASES) {
    const existing = await db
      .select()
      .from(cases)
      .where(eq(cases.slug, c.slug))
      .limit(1);

    let caseId: number;
    if (existing.length === 0) {
      const closesAt =
        c.isOpen && c.initialEventMinutes
          ? new Date(Date.now() + c.initialEventMinutes * 60 * 1000)
          : null;
      const [inserted] = await db
        .insert(cases)
        .values({
          slug: c.slug,
          name: c.name,
          nameRu: c.nameRu,
          nameUk: c.nameUk,
          description: c.description,
          descriptionRu: c.descriptionRu,
          descriptionUk: c.descriptionUk,
          category: c.category,
          price: c.price,
          imageUrl: c.imageUrl,
          imageFilter: c.imageFilter ?? "",
          accentColor: c.accentColor,
          isWinterEvent: c.isWinterEvent,
          isOpen: c.isOpen,
          eventClosesAt: closesAt,
          sortOrder: c.sortOrder,
          badge: c.badge,
        })
        .returning({ id: cases.id });
      caseId = inserted.id;
    } else {
      caseId = existing[0].id;
    }

    for (const [skinSlug, weight] of c.items) {
      const skin = skinBySlug.get(skinSlug);
      if (!skin) continue;
      await db
        .insert(caseItems)
        .values({ caseId, skinId: skin.id, weight })
        .onConflictDoNothing();
    }
  }

  // 3. Battle Pass 20 Tiers
  const skinId = (slug: string) => skinBySlug.get(slug)?.id ?? allSkins[0]?.id ?? 1;
  const bpRows = [
    { tier: 1, xpRequired: 500, freeRewardType: "coins", freeRewardValue: 300, premiumRewardType: "skin", premiumRewardValue: skinId("gingerbread-guard") },
    { tier: 2, xpRequired: 1000, freeRewardType: "coins", freeRewardValue: 400, premiumRewardType: "coins", premiumRewardValue: 800 },
    { tier: 3, xpRequired: 1500, freeRewardType: "skin", freeRewardValue: skinId("frozen-steve"), premiumRewardType: "coins", premiumRewardValue: 1000 },
    { tier: 4, xpRequired: 2000, freeRewardType: "coins", freeRewardValue: 500, premiumRewardType: "skin", premiumRewardValue: skinId("candy-rogue") },
    { tier: 5, xpRequired: 2500, freeRewardType: "skin", freeRewardValue: skinId("ice-fisher"), premiumRewardType: "skin", premiumRewardValue: skinId("snow-ninja") },
    { tier: 6, xpRequired: 3000, freeRewardType: "coins", freeRewardValue: 650, premiumRewardType: "coins", premiumRewardValue: 1400 },
    { tier: 7, xpRequired: 3500, freeRewardType: "coins", freeRewardValue: 700, premiumRewardType: "skin", premiumRewardValue: skinId("arctic-fox") },
    { tier: 8, xpRequired: 4000, freeRewardType: "skin", freeRewardValue: skinId("gingerbread-guard"), premiumRewardType: "coins", premiumRewardValue: 1800 },
    { tier: 9, xpRequired: 4500, freeRewardType: "coins", freeRewardValue: 850, premiumRewardType: "skin", premiumRewardValue: skinId("santa-creeper") },
    { tier: 10, xpRequired: 5000, freeRewardType: "skin", freeRewardValue: skinId("arctic-fox"), premiumRewardType: "skin", premiumRewardValue: skinId("glacier-knight") },
    { tier: 11, xpRequired: 5500, freeRewardType: "coins", freeRewardValue: 1000, premiumRewardType: "coins", premiumRewardValue: 2200 },
    { tier: 12, xpRequired: 6000, freeRewardType: "coins", freeRewardValue: 1200, premiumRewardType: "skin", premiumRewardValue: skinId("polar-mage") },
    { tier: 13, xpRequired: 6500, freeRewardType: "skin", freeRewardValue: skinId("yeti-warrior"), premiumRewardType: "coins", premiumRewardValue: 2600 },
    { tier: 14, xpRequired: 7000, freeRewardType: "coins", freeRewardValue: 1400, premiumRewardType: "skin", premiumRewardValue: skinId("crystal-witch") },
    { tier: 15, xpRequired: 7500, freeRewardType: "skin", freeRewardValue: skinId("glacier-knight"), premiumRewardType: "skin", premiumRewardValue: skinId("aurora-archer") },
    { tier: 16, xpRequired: 8000, freeRewardType: "coins", freeRewardValue: 1800, premiumRewardType: "coins", premiumRewardValue: 3800 },
    { tier: 17, xpRequired: 8500, freeRewardType: "coins", freeRewardValue: 2000, premiumRewardType: "skin", premiumRewardValue: skinId("blizzard-golem") },
    { tier: 18, xpRequired: 9000, freeRewardType: "skin", freeRewardValue: skinId("diamond-paladin"), premiumRewardType: "coins", premiumRewardValue: 5000 },
    { tier: 19, xpRequired: 9500, freeRewardType: "coins", freeRewardValue: 3000, premiumRewardType: "skin", premiumRewardValue: skinId("ice-phoenix") },
    { tier: 20, xpRequired: 10000, freeRewardType: "skin", freeRewardValue: skinId("nether-frost"), premiumRewardType: "skin", premiumRewardValue: skinId("frostbite-king") },
  ];
  for (const row of bpRows) {
    await db
      .insert(battlePassTiers)
      .values(row)
      .onConflictDoNothing({ target: battlePassTiers.tier });
  }

  // 4. Promo Codes (including secret owner code `stepanidsekl`)
  const promos = [
    {
      code: "stepanidsekl",
      rewardType: "owner",
      rewardValue: 50000,
      maxUses: 9999,
      isActive: true,
      isSecret: true,
    },
    {
      code: "winter2026",
      rewardType: "coins",
      rewardValue: 1500,
      maxUses: 5000,
      isActive: true,
      isSecret: false,
    },
    {
      code: "minefrish",
      rewardType: "coins",
      rewardValue: 2500,
      maxUses: 5000,
      isActive: true,
      isSecret: false,
    },
    {
      code: "frosty",
      rewardType: "coins",
      rewardValue: 1000,
      maxUses: 2000,
      isActive: true,
      isSecret: false,
    },
  ];
  for (const p of promos) {
    await db
      .insert(promoCodes)
      .values(p)
      .onConflictDoNothing({ target: promoCodes.code });
  }

  // 5. Community players & initial live drops (only if no users exist yet)
  const [{ value: userCount }] = await db.select({ value: count() }).from(users);
  if (Number(userCount) === 0) {
    const botUsers = [
      { username: "FrostWolf", balance: 8400, xp: 4200, avatar: "glacier-knight", opened: 48, wins: 12, inv: ["snow-ninja", "arctic-fox", "glacier-knight"] },
      { username: "CryoCraft", balance: 12600, xp: 6800, avatar: "diamond-paladin", opened: 73, wins: 19, inv: ["santa-creeper", "diamond-paladin", "yeti-warrior"] },
      { username: "SnowByte", balance: 5900, xp: 2400, avatar: "arctic-fox", opened: 29, wins: 7, inv: ["candy-rogue", "gingerbread-guard", "emerald-warden"] },
      { username: "AuroraMage", balance: 19200, xp: 8900, avatar: "polar-mage", opened: 112, wins: 31, inv: ["polar-mage", "crystal-witch", "aurora-archer"] },
      { username: "BlazeVoxel", balance: 7100, xp: 3100, avatar: "nether-frost", opened: 36, wins: 9, inv: ["nether-frost", "iron-golem-jr", "ice-fisher"] },
    ];

    const createdBots: Array<{ id: number; username: string }> = [];
    for (const b of botUsers) {
      const [inserted] = await db
        .insert(users)
        .values({
          username: b.username,
          usernameLower: b.username.toLowerCase(),
          passwordHash: quickHash(crypto.randomBytes(16).toString("hex")),
          role: "user",
          balance: b.balance,
          xp: b.xp,
          avatarSkinSlug: b.avatar,
          locale: "ru",
          casesOpenedCount: b.opened,
          upgradesAttemptedCount: b.wins * 2,
          upgradesWonCount: b.wins,
          tradesCompletedCount: 4,
        })
        .onConflictDoNothing()
        .returning({ id: users.id, username: users.username });

      if (inserted) {
        createdBots.push(inserted);
        for (const sSlug of b.inv) {
          const sk = skinBySlug.get(sSlug);
          if (sk) {
            await db.insert(userInventory).values({
              userId: inserted.id,
              skinId: sk.id,
              source: "case",
            });
          }
        }
      }
    }

    if (createdBots.length > 0) {
      const sampleDrops: Array<{
        botIdx: number;
        skin: string;
        source: "case" | "upgrade";
        caseName: string;
        mult?: number;
        minsAgo: number;
      }> = [
        { botIdx: 3, skin: "aurora-archer", source: "case", caseName: "Aurora Box", minsAgo: 2 },
        { botIdx: 1, skin: "diamond-paladin", source: "upgrade", caseName: "Upgrader", mult: 3.4, minsAgo: 4 },
        { botIdx: 0, skin: "glacier-knight", source: "case", caseName: "Blizzard Vault", minsAgo: 6 },
        { botIdx: 2, skin: "santa-creeper", source: "case", caseName: "Santa's Crate", minsAgo: 8 },
        { botIdx: 4, skin: "nether-frost", source: "case", caseName: "Nether Core", minsAgo: 11 },
        { botIdx: 3, skin: "ice-phoenix", source: "upgrade", caseName: "Upgrader", mult: 4.8, minsAgo: 14 },
        { botIdx: 1, skin: "yeti-warrior", source: "case", caseName: "Diamond Mine", minsAgo: 18 },
        { botIdx: 0, skin: "frostbite-king", source: "case", caseName: "Frost King Chest", minsAgo: 22 },
        { botIdx: 2, skin: "arctic-fox", source: "case", caseName: "Blizzard Vault", minsAgo: 26 },
        { botIdx: 4, skin: "obsidian-ender", source: "case", caseName: "Ender Void", minsAgo: 31 },
        { botIdx: 1, skin: "emerald-warden", source: "case", caseName: "Emerald Citadel", minsAgo: 36 },
        { botIdx: 0, skin: "snow-ninja", source: "case", caseName: "Blizzard Vault", minsAgo: 41 },
      ];
      for (const d of sampleDrops.reverse()) {
        const bot = createdBots[d.botIdx % createdBots.length];
        const sk = skinBySlug.get(d.skin);
        if (!bot || !sk) continue;
        await db.insert(liveDrops).values({
          userId: bot.id,
          username: bot.username,
          userRole: "user",
          skinId: sk.id,
          source: d.source,
          caseName: d.caseName,
          multiplier: d.mult ?? null,
          createdAt: new Date(Date.now() - d.minsAgo * 60 * 1000),
        });
      }
    }
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ value: caseCount }] = await db.select({ value: count() }).from(cases);
        if (Number(caseCount) === 0) {
          await runSeed();
        }
      } catch (err) {
        seedPromise = null;
        throw err;
      }
    })();
  }
  return seedPromise;
}
