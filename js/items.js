/** Itens: blocos usam id positivo; ferramentas usam prefixo tool- */
export const ITEM_META = {
  'tool-wood-pick': { name: 'Picareta Madeira', type: 'pickaxe', tier: 1, durability: 59, miningSpeed: 2 },
  'tool-stone-pick': { name: 'Picareta Pedra', type: 'pickaxe', tier: 2, durability: 131, miningSpeed: 4 },
  'tool-iron-pick': { name: 'Picareta Ferro', type: 'pickaxe', tier: 3, durability: 250, miningSpeed: 6 },
  'tool-wood-sword': { name: 'Espada Madeira', type: 'sword', tier: 1, durability: 59, damage: 4 },
  'tool-stone-sword': { name: 'Espada Pedra', type: 'sword', tier: 2, durability: 131, damage: 5 },
  'tool-iron-sword': { name: 'Espada Ferro', type: 'sword', tier: 3, durability: 250, damage: 6 },
  'tool-wood-axe': { name: 'Machado Madeira', type: 'axe', tier: 1, durability: 59, miningSpeed: 2 },
  'tool-stick': { name: 'Graveto', type: 'misc' },
  'item-iron': { name: 'Barra Ferro', type: 'material' },
  'item-coal': { name: 'Carvão', type: 'material' },
};

export function isToolKey(key) {
  return typeof key === 'string' && key.startsWith('tool-');
}

export function isBlockItem(key) {
  return typeof key === 'number' || (typeof key === 'string' && /^\d+$/.test(key));
}

export function itemKeyToId(key) {
  if (typeof key === 'number') return key;
  if (/^\d+$/.test(String(key))) return parseInt(key, 10);
  return null;
}

export function normalizeStack(stack) {
  if (!stack) return null;
  if (stack.kind === 'block') return { kind: 'block', id: stack.id, count: stack.count || 1 };
  if (stack.kind === 'tool') return { kind: 'tool', key: stack.key, durability: stack.durability };
  return stack;
}