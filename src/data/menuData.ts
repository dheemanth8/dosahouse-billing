import type { KitchenGroupId, MenuCategory, MenuItem } from '../types';

export const DEFAULT_PARCEL_CHARGE = 5;
export const DEFAULT_DISCOUNT_PCT = 10;
export const DISCOUNT_THRESHOLD_AMOUNT = 1000;
export const DISCOUNT_BELOW_THRESHOLD_PCT = 5;
export const DISCOUNT_ABOVE_THRESHOLD_PCT = 10;
export const TOTAL_TABLES = 20;

export const KITCHEN_GROUPS: { id: KitchenGroupId; title: string; shortTitle: string }[] = [
  { id: 'dosas', title: 'DOSAS', shortTitle: 'Dosas' },
  { id: 'idly-vada', title: 'IDLY & VADA', shortTitle: 'Idly/Vada' },
  { id: 'pongal', title: 'PONGAL', shortTitle: 'Pongal' },
  { id: 'others', title: 'POORI / CHAPATHI / OTHERS', shortTitle: 'Others' },
];

export function getKitchenGroupForCategory(category: string): KitchenGroupId {
  if (category === 'dosas') return 'dosas';
  if (category === 'idly-vada') return 'idly-vada';
  if (category === 'pongal') return 'pongal';
  return 'others';
}

export function getKitchenGroupForItem(
  itemNum: number,
  menuItems: MenuItem[] = MENU_ITEMS,
): KitchenGroupId {
  const menuItem =
    menuItems.find((m) => m.num === itemNum) || MENU_ITEMS.find((m) => m.num === itemNum);
  return getKitchenGroupForCategory(menuItem?.category || '');
}

export const MENU_CATEGORIES: MenuCategory[] = [
  { id: 'all', label: 'All (78)' },
  { id: 'pongal', label: 'Pongal' },
  { id: 'dosas', label: 'Dosas' },
  { id: 'idly-vada', label: 'Idly & Vada' },
  { id: 'tiffin-specials', label: 'More Tiffins' },
  { id: 'tea-coffee', label: 'Tea & Coffee' },
  { id: 'cool-drinks', label: 'Cool Drinks' },
];

export const MENU_ITEMS: MenuItem[] = [
  // --- DOSAS (1–35) ---
  { num: 1, name: 'Plain Dosa', price: 60, category: 'dosas', timing: 'all' },
  { num: 2, name: 'Ghee Plain Dosa', price: 110, category: 'dosas', timing: 'all' },
  { num: 3, name: 'Masala Dosa', price: 70, category: 'dosas', timing: 'all' },
  { num: 4, name: 'Karam Dosa', price: 70, category: 'dosas', timing: 'all' },
  { num: 5, name: 'Onion Dosa', price: 70, category: 'dosas', timing: 'all' },
  { num: 6, name: 'Ghee Masala Dosa', price: 130, category: 'dosas', timing: 'all' },
  { num: 7, name: 'Ghee Karam Dosa', price: 130, category: 'dosas', timing: 'all' },
  { num: 8, name: 'Ghee Onion Dosa', price: 130, category: 'dosas', timing: 'all' },
  { num: 9, name: 'Butter Dosa', price: 120, category: 'dosas', timing: 'all' },
  { num: 10, name: 'Butter Masala Dosa', price: 130, category: 'dosas', timing: 'all' },
  { num: 11, name: 'Kaju Podi Dosa', price: 150, category: 'dosas', timing: 'all' },
  { num: 12, name: 'Ghee Kaju Podi Dosa', price: 190, category: 'dosas', timing: 'all' },
  { num: 13, name: 'Pesarattu', price: 80, category: 'dosas', timing: 'all' },
  { num: 14, name: 'Ghee Pesarattu', price: 130, category: 'dosas', timing: 'all' },
  { num: 15, name: 'Onion Pesarattu', price: 90, category: 'dosas', timing: 'all' },
  { num: 16, name: 'Ghee Onion Pesarattu', price: 140, category: 'dosas', timing: 'all' },
  { num: 17, name: 'Masala Pesarattu', price: 90, category: 'dosas', timing: 'all' },
  { num: 18, name: 'Ghee Masala Pesarattu', price: 140, category: 'dosas', timing: 'all' },
  { num: 19, name: 'Cheese Dosa', price: 140, category: 'dosas', timing: 'all' },
  { num: 20, name: 'Paneer Dosa', price: 140, category: 'dosas', timing: 'all' },
  { num: 21, name: 'Ghee Paneer Dosa', price: 190, category: 'dosas', timing: 'all' },
  { num: 22, name: 'Set Dosa', price: 90, category: 'dosas', timing: 'all' },
  { num: 23, name: 'Ghee Set Dosa', price: 140, category: 'dosas', timing: 'all' },
  { num: 24, name: 'Ravva Dosa', price: 80, category: 'dosas', timing: 'all' },
  { num: 25, name: 'Ghee Ravva Dosa', price: 130, category: 'dosas', timing: 'all' },
  { num: 26, name: 'Onion Ravva Dosa', price: 90, category: 'dosas', timing: 'all' },
  { num: 27, name: 'Ghee Onion Ravva Dosa', price: 140, category: 'dosas', timing: 'all' },
  { num: 28, name: 'Ravva Masala Dosa', price: 90, category: 'dosas', timing: 'all' },
  { num: 29, name: 'Ghee Ravva Masala Dosa', price: 140, category: 'dosas', timing: 'all' },
  { num: 30, name: 'Butter Ravva Dosa', price: 140, category: 'dosas', timing: 'all' },
  { num: 31, name: 'Butter Onion Ravva Dosa', price: 160, category: 'dosas', timing: 'all', subtitle: 'Butter Masala Ravva Dosa' },
  { num: 32, name: 'Onion Utappam', price: 80, category: 'dosas', timing: 'all' },
  { num: 33, name: 'Ghee Onion Utappam', price: 130, category: 'dosas', timing: 'all' },
  { num: 34, name: 'Tomato Utappam', price: 80, category: 'dosas', timing: 'all' },
  { num: 35, name: 'Ghee Tomato Utappam', price: 130, category: 'dosas', timing: 'all' },

  // --- IDLY & VADA (36–47) ---
  { num: 36, name: 'Idly (2)', price: 40, category: 'idly-vada', timing: 'all' },
  { num: 37, name: 'Ghee Idly (2)', price: 70, category: 'idly-vada', timing: 'all' },
  { num: 38, name: 'Sambar Idly (2)', price: 60, category: 'idly-vada', timing: 'all' },
  { num: 39, name: '2 Idly + 1 Vada', price: 70, category: 'idly-vada', timing: 'morning' },
  { num: 40, name: 'Sambar 2 Idly + 1 Vada', price: 80, category: 'idly-vada', timing: 'morning' },
  { num: 41, name: '(1) Idly (1) Vada', price: 50, category: 'idly-vada', timing: 'morning' },
  { num: 42, name: 'Sambar (1) Idly (1) Vada', price: 60, category: 'idly-vada', timing: 'morning' },
  { num: 43, name: 'Idly (1)', price: 20, category: 'idly-vada', timing: 'all' },
  { num: 44, name: 'Vada (2)', price: 70, category: 'idly-vada', timing: 'morning' },
  { num: 45, name: 'Vada (1)', price: 35, category: 'idly-vada', timing: 'morning' },
  { num: 46, name: 'Sambar Vada (2)', price: 90, category: 'idly-vada', timing: 'morning' },
  { num: 47, name: 'Sambar Vada (1)', price: 45, category: 'idly-vada', timing: 'morning' },

  // --- PONGAL (48–49) ---
  { num: 48, name: 'Pure Ghee Pongal', price: 70, category: 'pongal', timing: 'morning' },
  { num: 49, name: 'Vada, Pongal', price: 90, category: 'pongal', timing: 'morning' },

  // --- MORE TIFFINS (50–55) ---
  { num: 50, name: 'Poori', price: 70, category: 'tiffin-specials', timing: 'morning' },
  { num: 51, name: 'Poori (1)', price: 35, category: 'tiffin-specials', timing: 'morning' },
  { num: 52, name: 'Chapathi', price: 70, category: 'tiffin-specials', timing: 'evening' },
  { num: 53, name: 'Parota', price: 70, category: 'tiffin-specials', timing: 'evening' },
  { num: 54, name: 'Chole Puri', price: 90, category: 'tiffin-specials', timing: 'evening' },
  { num: 55, name: 'Poori & Chole Curry', price: 110, category: 'tiffin-specials', timing: 'evening' },

  // --- CUT DOSAS (56–61) ---
  { num: 56, name: 'Masala Dosa Cut', price: 80, category: 'dosas', timing: 'all' },
  { num: 57, name: 'Onion Dosa Cut', price: 80, category: 'dosas', timing: 'all' },
  { num: 58, name: 'Karam Dosa Cut', price: 80, category: 'dosas', timing: 'all' },
  { num: 59, name: 'Ghee Masala Dosa Cut', price: 140, category: 'dosas', timing: 'all' },
  { num: 60, name: 'Ghee Onion Dosa Cut', price: 140, category: 'dosas', timing: 'all' },
  { num: 61, name: 'Ghee Karam Dosa Cut', price: 140, category: 'dosas', timing: 'all' },

  // --- SINGLE EXTRAS (62–64) ---
  { num: 62, name: 'Sambar Idly (1)', price: 30, category: 'idly-vada', timing: 'all' },
  { num: 63, name: 'Chapathi (1)', price: 40, category: 'tiffin-specials', timing: 'evening' },
  { num: 64, name: 'Parota (1)', price: 40, category: 'tiffin-specials', timing: 'evening' },

  // --- TEA & COFFEE (65–71) ---
  { num: 65, name: 'Tea', price: 15, category: 'tea-coffee', timing: 'all' },
  { num: 66, name: 'Filter Coffee', price: 20, category: 'tea-coffee', timing: 'all' },
  { num: 67, name: 'Boost', price: 20, category: 'tea-coffee', timing: 'all' },
  { num: 68, name: 'Horlicks', price: 20, category: 'tea-coffee', timing: 'all' },
  { num: 69, name: 'Badam Milk', price: 20, category: 'tea-coffee', timing: 'all' },
  { num: 70, name: 'Milk', price: 15, category: 'tea-coffee', timing: 'all' },
  { num: 71, name: 'Single Tea', price: 10, category: 'tea-coffee', timing: 'all' },

  // --- COOL DRINKS (72–77) ---
  { num: 72, name: 'Water Bottle', price: 20, category: 'cool-drinks', timing: 'all' },
  { num: 73, name: 'Cool Water Bottle', price: 25, category: 'cool-drinks', timing: 'all' },
  { num: 74, name: 'Cool Drink', price: 25, category: 'cool-drinks', timing: 'all' },
  { num: 75, name: 'Butter Milk', price: 35, category: 'cool-drinks', timing: 'all' },
  { num: 76, name: 'Maaza / Pulpy', price: 30, category: 'cool-drinks', timing: 'all' },
  { num: 77, name: 'Cool Badam Milk', price: 40, category: 'cool-drinks', timing: 'all' },

  // --- SPECIAL PLATTER ---
  { num: 78, name: 'Mini Tiffin', price: 180, category: 'tiffin-specials', timing: 'morning', code_label: 'SP' },
];
