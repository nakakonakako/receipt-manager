import {
  Apple,
  Bookmark,
  Banknote,
  ChartColumn,
  Cloud,
  Coffee,
  Coins,
  CreditCard,
  Dog,
  Fuel,
  Gamepad2,
  Gift,
  House,
  Landmark,
  Pill,
  Plane,
  ReceiptText,
  Shirt,
  ShoppingCart,
  Smartphone,
  Star,
  Store,
  TrainFront,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { DEFAULT_PRESET_ICON, PRESET_ICON_SUGGESTIONS } from './emoji.ts'

type PresetIconDefinition = { Icon: LucideIcon; label: string }

/**
 * Presets store an emoji (kept for existing data); the UI draws the matching
 * Lucide icon instead. Unknown values fall back to the receipt icon.
 */
const PRESET_ICONS: Record<string, PresetIconDefinition> = {
  '🧾': { Icon: ReceiptText, label: 'レシート' },
  '💳': { Icon: CreditCard, label: 'カード' },
  '💰': { Icon: Coins, label: '小銭' },
  '💴': { Icon: Banknote, label: 'お札' },
  '🏦': { Icon: Landmark, label: '銀行' },
  '🏪': { Icon: Store, label: 'お店' },
  '🛒': { Icon: ShoppingCart, label: '買い物' },
  '📊': { Icon: ChartColumn, label: 'グラフ' },
  '🍎': { Icon: Apple, label: '食料品' },
  '🍽️': { Icon: Utensils, label: '外食' },
  '☕': { Icon: Coffee, label: 'カフェ' },
  '⛽': { Icon: Fuel, label: 'ガソリン' },
  '🚃': { Icon: TrainFront, label: '電車' },
  '✈️': { Icon: Plane, label: '旅行' },
  '🏠': { Icon: House, label: '住まい' },
  '👕': { Icon: Shirt, label: '衣類' },
  '💊': { Icon: Pill, label: '薬' },
  '📱': { Icon: Smartphone, label: 'スマホ' },
  '🎮': { Icon: Gamepad2, label: '趣味' },
  '🎁': { Icon: Gift, label: 'ギフト' },
  '🐶': { Icon: Dog, label: 'ペット' },
  '⭐': { Icon: Star, label: 'お気に入り' },
  '🔖': { Icon: Bookmark, label: 'しおり' },
  '☁️': { Icon: Cloud, label: 'サービス' },
}

// Saved values may or may not carry the emoji variation selector (U+FE0F).
const normalize = (value: string) => value.replace(/\uFE0F/g, '').trim()

const ICONS_BY_KEY = new Map(
  Object.entries(PRESET_ICONS).map(([emoji, icon]) => [normalize(emoji), icon])
)

export const getPresetIcon = (value?: string | null): PresetIconDefinition =>
  (value ? ICONS_BY_KEY.get(normalize(value)) : undefined) ??
  PRESET_ICONS[DEFAULT_PRESET_ICON]

export const PRESET_ICON_OPTIONS = PRESET_ICON_SUGGESTIONS.map((value) => ({
  value,
  ...getPresetIcon(value),
}))
