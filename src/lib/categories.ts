export type Category =
  | 'food-fast-food'
  | 'food-convenience'
  | 'food-dining'
  | 'food-delivery'
  | 'food-groceries'
  | 'food-drinks'
  | 'gas'
  | 'shopping-clothing'
  | 'shopping-general'
  | 'shopping-online'
  | 'subscriptions'
  | 'entertainment'
  | 'health'
  | 'personal'
  | 'transfer'
  | 'income'
  | 'zelle'
  | 'debt-payoff'
  | 'trading-cards'
  | 'therapy'
  | 'gifts'
  | 'poker'
  | 'other';

export interface CategoryInfo {
  id: Category;
  label: string;
  emoji: string;
  color: string;
  group: string;
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  'food-fast-food': { id: 'food-fast-food', label: 'Fast Food', emoji: '🍔', color: '#ef4444', group: 'Food' },
  'food-convenience': { id: 'food-convenience', label: 'Convenience', emoji: '🏪', color: '#f97316', group: 'Food' },
  'food-dining': { id: 'food-dining', label: 'Dining Out', emoji: '🍽️', color: '#f59e0b', group: 'Food' },
  'food-delivery': { id: 'food-delivery', label: 'Delivery', emoji: '🛵', color: '#eab308', group: 'Food' },
  'food-groceries': { id: 'food-groceries', label: 'Groceries', emoji: '🥬', color: '#84cc16', group: 'Food' },
  'food-drinks': { id: 'food-drinks', label: 'Drinks', emoji: '🥤', color: '#22c55e', group: 'Food' },
  'gas': { id: 'gas', label: 'Gas', emoji: '⛽', color: '#06b6d4', group: 'Transportation' },
  'shopping-clothing': { id: 'shopping-clothing', label: 'Clothing', emoji: '👕', color: '#8b5cf6', group: 'Shopping' },
  'shopping-general': { id: 'shopping-general', label: 'Shopping', emoji: '🛒', color: '#a855f7', group: 'Shopping' },
  'shopping-online': { id: 'shopping-online', label: 'Online Shopping', emoji: '📦', color: '#d946ef', group: 'Shopping' },
  'subscriptions': { id: 'subscriptions', label: 'Subscriptions', emoji: '📱', color: '#ec4899', group: 'Bills' },
  'entertainment': { id: 'entertainment', label: 'Entertainment', emoji: '🎮', color: '#f43f5e', group: 'Entertainment' },
  'health': { id: 'health', label: 'Health', emoji: '💊', color: '#14b8a6', group: 'Health' },
  'personal': { id: 'personal', label: 'Personal', emoji: '👤', color: '#6366f1', group: 'Personal' },
  'transfer': { id: 'transfer', label: 'Transfer', emoji: '🔄', color: '#64748b', group: 'Transfers' },
  'income': { id: 'income', label: 'Income', emoji: '💰', color: '#22c55e', group: 'Income' },
  'zelle': { id: 'zelle', label: 'Zelle', emoji: '💸', color: '#7c3aed', group: 'Personal' },
  'debt-payoff': { id: 'debt-payoff', label: 'Debt Payoff', emoji: '💳', color: '#475569', group: 'Debt' },
  'trading-cards': { id: 'trading-cards', label: 'Trading Cards', emoji: '🃏', color: '#f472b6', group: 'Hobbies' },
  'therapy': { id: 'therapy', label: 'Therapy', emoji: '🧘', color: '#2dd4bf', group: 'Health' },
  'gifts': { id: 'gifts', label: 'Gifts', emoji: '🎁', color: '#fb923c', group: 'Personal' },
  'poker': { id: 'poker', label: 'Poker', emoji: '♠️', color: '#dc2626', group: 'Personal' },
  'other': { id: 'other', label: 'Other', emoji: '📋', color: '#94a3b8', group: 'Other' },
};

// Patterns matched in order — first match wins.
// 7-ELEVEN, RACETRAC, and TARGET are handled separately in categorize() below.
const PATTERNS: [RegExp, Category][] = [
  // ---- Income (before the generic Zelle rule so payouts route as income) ----
  [/PAYROLL/i, 'income'],
  [/DIRECT DEPOSIT|DIR DEP/i, 'income'],
  [/ACME CORP/i, 'income'],
  [/FREELANCE/i, 'income'],
  [/ETSY SELLER/i, 'income'], // seller payout — must match before generic ETSY

  // ---- Fast food ----
  [/TACO BELL/i, 'food-fast-food'],
  [/CHIPOTLE/i, 'food-fast-food'],
  [/MCDONALD/i, 'food-fast-food'],
  [/WENDY/i, 'food-fast-food'],
  [/BURGER KING/i, 'food-fast-food'],
  [/CHICK-?FIL-?A/i, 'food-fast-food'],
  [/WHATABURGER/i, 'food-fast-food'],
  [/RAISING CANE/i, 'food-fast-food'],
  [/SUBWAY/i, 'food-fast-food'],
  [/JIMMY JOHN/i, 'food-fast-food'],
  [/PANDA EXPRESS/i, 'food-fast-food'],
  [/IN-?N-?OUT/i, 'food-fast-food'],
  [/SHAKE SHACK/i, 'food-fast-food'],
  [/POPEYES/i, 'food-fast-food'],
  [/KFC/i, 'food-fast-food'],
  [/ARBYS/i, 'food-fast-food'],

  // ---- Coffee / convenience ----
  [/STARBUCKS/i, 'food-convenience'],
  [/DUNKIN/i, 'food-convenience'],
  [/DUTCH BROS/i, 'food-convenience'],

  // ---- Dining out ----
  [/CAVA/i, 'food-dining'],
  [/CHEESECAKE/i, 'food-dining'],
  [/OLIVE GARDEN/i, 'food-dining'],
  [/PANERA/i, 'food-dining'],

  // ---- Food delivery ----
  [/UBER\s*\*?\s*EATS|UBER.*EATS/i, 'food-delivery'],
  [/DOORDASH/i, 'food-delivery'],
  [/GRUBHUB/i, 'food-delivery'],
  [/POSTMATES/i, 'food-delivery'],

  // ---- Groceries ----
  [/KROGER/i, 'food-groceries'],
  [/H-?E-?B\b|\bHEB\b/i, 'food-groceries'],
  [/TRADER JOE/i, 'food-groceries'],
  [/WHOLE FOODS/i, 'food-groceries'],
  [/ALDI/i, 'food-groceries'],
  [/SAFEWAY/i, 'food-groceries'],
  [/PUBLIX/i, 'food-groceries'],
  [/INSTACART/i, 'food-groceries'],
  [/SPROUTS/i, 'food-groceries'],
  [/COSTCO/i, 'food-groceries'],

  // ---- Gas ----
  [/CHEVRON/i, 'gas'],
  [/SHELL/i, 'gas'],
  [/EXXON/i, 'gas'],
  [/MOBIL/i, 'gas'],
  [/\bBP\b/i, 'gas'],
  [/MURPHY/i, 'gas'],
  [/VALERO/i, 'gas'],
  [/PHILLIPS 66/i, 'gas'],
  [/QUIKTRIP|\bQT\b/i, 'gas'],
  [/BUC-?EE/i, 'gas'],

  // ---- Subscriptions (streaming, software, fitness) ----
  [/NETFLIX/i, 'subscriptions'],
  [/SPOTIFY/i, 'subscriptions'],
  [/HULU/i, 'subscriptions'],
  [/DISNEY/i, 'subscriptions'],
  [/YOUTUBE PREMIUM/i, 'subscriptions'],
  [/\bHBO\b|\bMAX\b/i, 'subscriptions'],
  [/PRIME VIDEO/i, 'subscriptions'],
  [/APPLE\.COM\/BILL/i, 'subscriptions'],
  [/ADOBE/i, 'subscriptions'],
  [/CANVA/i, 'subscriptions'],
  [/FIGMA/i, 'subscriptions'],
  [/GITHUB/i, 'subscriptions'],
  [/CLAUDE\.AI|ANTHROPIC/i, 'subscriptions'],
  [/OPENAI|CHATGPT/i, 'subscriptions'],
  [/PATREON/i, 'subscriptions'],
  [/AUDIBLE/i, 'subscriptions'],
  [/PLANET FITNESS/i, 'subscriptions'],
  [/L\s?A\s+FITNESS/i, 'subscriptions'],
  [/EQUINOX/i, 'subscriptions'],
  [/PELOTON/i, 'subscriptions'],

  // ---- Entertainment ----
  [/\bAMC\b/i, 'entertainment'],
  [/CINEMARK/i, 'entertainment'],
  [/REGAL/i, 'entertainment'],
  [/STEAM/i, 'entertainment'],
  [/PLAYSTATION/i, 'entertainment'],
  [/XBOX/i, 'entertainment'],
  [/TOPGOLF/i, 'entertainment'],
  [/DAVE\s*&\s*BUSTER|DAVE AND BUSTER/i, 'entertainment'],
  [/RIOT\s?GAMES/i, 'entertainment'],

  // ---- Shopping ----
  [/AMAZON/i, 'shopping-online'],
  [/BEST BUY/i, 'shopping-online'],
  [/APPLE STORE/i, 'shopping-online'],
  [/ETSY/i, 'shopping-online'],
  [/WALMART/i, 'shopping-general'],
  [/GAMESTOP/i, 'shopping-general'],
  [/NIKE/i, 'shopping-clothing'],
  [/NORDSTROM/i, 'shopping-clothing'],
  // AMAZON, TARGET, WALMART, BEST BUY, etc. — TARGET handled specially below

  // ---- Health / pharmacy ----
  [/WALGREENS/i, 'health'],
  [/\bCVS\b/i, 'health'],
  [/RITE AID/i, 'health'],

  // ---- Zelle (generic — after income rules above) ----
  [/Zelle/i, 'zelle'],

  // ---- Transfers ----
  [/Online Transfer|TRANSFER TO|TRANSFER FROM|TRANSFER/i, 'transfer'],
];

/**
 * Amount-based thresholds for gas station convenience purchases:
 * - 7-Eleven $15+ = gas, under $15 = convenience snack
 * - RaceTrac $10+ = gas, under $10 = convenience snack
 */
const SEVEN_ELEVEN_GAS_THRESHOLD = 15;
const RACETRAC_GAS_THRESHOLD = 10;

export function categorize(description: string, amount?: number): { category: Category; auto: boolean } {
  const absAmount = Math.abs(amount ?? 0);

  // Special 7-Eleven logic: high amounts = gas, low = convenience
  if (/7-ELEVEN/i.test(description)) {
    if (absAmount >= SEVEN_ELEVEN_GAS_THRESHOLD) {
      return { category: 'gas', auto: true };
    }
    return { category: 'food-convenience', auto: true };
  }

  // Special RaceTrac logic: high amounts = gas, low = convenience snack
  if (/RACETRAC/i.test(description)) {
    if (absAmount >= RACETRAC_GAS_THRESHOLD) {
      return { category: 'gas', auto: true };
    }
    return { category: 'food-convenience', auto: true };
  }

  // TARGET — always general shopping
  if (/TARGET/i.test(description)) {
    return { category: 'shopping-general', auto: true };
  }

  for (const [pattern, category] of PATTERNS) {
    if (pattern.test(description)) {
      return { category, auto: true };
    }
  }
  return { category: 'other', auto: false };
}

export function getCategoryInfo(category: Category): CategoryInfo {
  return CATEGORIES[category] || CATEGORIES.other;
}
