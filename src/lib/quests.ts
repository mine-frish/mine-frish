import type { Locale } from "@/db/schema";
import type { PublicUser } from "./auth";

export interface QuestDef {
  key: string;
  title: Record<Locale, string>;
  xpReward: number;
  coinsReward: number;
  target: number;
  getProgress: (user: PublicUser) => number;
}

export const WINTER_QUESTS: QuestDef[] = [
  {
    key: "first_case",
    title: {
      en: "First Frost: Open 1 case",
      ru: "Первый мороз: Откройте 1 кейс",
      uk: "Перший мороз: Відкрийте 1 кейс",
    },
    xpReward: 400,
    coinsReward: 300,
    target: 1,
    getProgress: (u) => u.casesOpenedCount,
  },
  {
    key: "five_cases",
    title: {
      en: "Crate Hunter: Open 5 cases",
      ru: "Охотник за кейсами: Откройте 5 кейсов",
      uk: "Мисливець за кейсами: Відкрийте 5 кейсів",
    },
    xpReward: 800,
    coinsReward: 750,
    target: 5,
    getProgress: (u) => u.casesOpenedCount,
  },
  {
    key: "fifteen_cases",
    title: {
      en: "Blizzard Collector: Open 15 cases",
      ru: "Коллекционер вьюги: Откройте 15 кейсов",
      uk: "Колекціонер хуртовини: Відкрийте 15 кейсів",
    },
    xpReward: 1500,
    coinsReward: 1600,
    target: 15,
    getProgress: (u) => u.casesOpenedCount,
  },
  {
    key: "first_upgrade",
    title: {
      en: "Risk Taker: Attempt 1 upgrade",
      ru: "Игрок на удачу: Попробуйте 1 апгрейд",
      uk: "Гравець на удачу: Спробуйте 1 апгрейд",
    },
    xpReward: 450,
    coinsReward: 350,
    target: 1,
    getProgress: (u) => u.upgradesAttemptedCount,
  },
  {
    key: "win_upgrade",
    title: {
      en: "Frost Forger: Win 1 upgrade",
      ru: "Кузнец льда: Выиграйте 1 апгрейд",
      uk: "Коваль льоду: Виграйте 1 апгрейд",
    },
    xpReward: 900,
    coinsReward: 800,
    target: 1,
    getProgress: (u) => u.upgradesWonCount,
  },
  {
    key: "first_trade",
    title: {
      en: "Winter Merchant: Complete 1 trade",
      ru: "Зимний торговец: Завершите 1 трейд",
      uk: "Зимовий торговець: Завершіть 1 трейд",
    },
    xpReward: 700,
    coinsReward: 600,
    target: 1,
    getProgress: (u) => u.tradesCompletedCount,
  },
];
