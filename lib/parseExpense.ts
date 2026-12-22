import { Category } from '@/types';

/**
 * Offline parser for the quick-add box.
 *
 * Given: free text such as "swiggy 250", "auto 80 rapido" or "₹1,200 dinner".
 * Approach: the last number is the amount (commas and ₹ allowed), the remaining
 * words are the description, and the category comes from a keyword table of
 * common Indian merchants and words. No network, no LLM.
 */

export interface ParsedExpense {
  amount: number;
  description: string;
  category: Category;
  /** True when a keyword matched; false means the category is a fallback. */
  confident: boolean;
}

const KEYWORDS: Record<Exclude<Category, 'other'>, string[]> = {
  food: [
    'swiggy', 'zomato', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'dunzo', 'dominos', 'pizza',
    'burger', 'kfc', 'mcd', 'mcdonalds', 'starbucks', 'cafe', 'coffee', 'chai', 'tea', 'samosa',
    'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'biryani', 'restaurant', 'groceries',
    'grocery', 'milk', 'fruits', 'vegetables', 'food', 'mess', 'canteen',
  ],
  travel: [
    'uber', 'ola', 'rapido', 'auto', 'cab', 'taxi', 'metro', 'bus', 'train', 'irctc', 'flight',
    'indigo', 'petrol', 'diesel', 'fuel', 'parking', 'toll', 'travel', 'mbta', 'lyft',
  ],
  shopping: [
    'amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'decathlon', 'ikea', 'shopping',
    'clothes', 'shoes', 'shirt', 'dress', 'gift', 'target', 'walmart',
  ],
  health: [
    'pharmacy', 'medicine', 'medicines', 'apollo', 'pharmeasy', 'doctor', 'clinic', 'hospital',
    'gym', 'cvs', 'walgreens', 'dental',
  ],
  entertainment: [
    'netflix', 'spotify', 'prime', 'hotstar', 'movie', 'movies', 'pvr', 'inox', 'bookmyshow',
    'concert', 'game', 'games', 'steam', 'youtube',
  ],
  bills: [
    'rent', 'electricity', 'wifi', 'internet', 'broadband', 'airtel', 'jio', 'vi', 'recharge',
    'phone', 'mobile', 'water', 'gas', 'bill', 'emi', 'insurance', 'maintenance',
  ],
  savings: ['sip', 'savings', 'mutual', 'fd', 'deposit', 'invest', 'investment'],
};

const LOOKUP: Map<string, Category> = new Map(
  (Object.entries(KEYWORDS) as [Category, string[]][]).flatMap(([cat, words]) =>
    words.map((w) => [w, cat] as [string, Category]),
  ),
);

const AMOUNT = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d{1,2}))?/gi;

export function parseExpense(input: string): ParsedExpense | null {
  const text = input.trim();
  if (!text) return null;

  let match: RegExpExecArray | null;
  let last: RegExpExecArray | null = null;
  AMOUNT.lastIndex = 0;
  while ((match = AMOUNT.exec(text)) !== null) last = match;
  if (!last) return null;

  const whole = Number(last[1].replace(/,/g, ''));
  const paise = last[2] ? Number(last[2].padEnd(2, '0')) : 0;
  const amount = whole + paise / 100;
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const rest = (text.slice(0, last.index) + ' ' + text.slice(last.index + last[0].length))
    .replace(/\s+/g, ' ')
    .trim();
  const words = rest.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

  let category: Category = 'other';
  let confident = false;
  for (const w of words) {
    const hit = LOOKUP.get(w);
    if (hit) {
      category = hit;
      confident = true;
      break;
    }
  }

  const description = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : 'Expense';
  return { amount, description, category, confident };
}
