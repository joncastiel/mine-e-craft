/** Receitas: grid flat (null = vazio), key = block id ou tool key */

function matchGrid(grid, pattern) {
  if (grid.length !== pattern.length) return false;
  for (let i = 0; i < grid.length; i++) {
    const g = grid[i];
    const p = pattern[i];
    if (p === null) {
      if (g !== null) return false;
    } else if (typeof p === 'number') {
      if (!g || g.kind !== 'block' || g.id !== p) return false;
    } else if (typeof p === 'string') {
      if (!g || (g.kind === 'tool' ? g.key !== p : g.kind === 'block' && String(g.id) !== p)) return false;
    }
  }
  return true;
}

const RECIPES_2 = [
  {
    pattern: [8, 8, null, null],
    result: () => ({ kind: 'tool', key: 'tool-stick', count: 4, durability: 1 }),
    shapeless: true,
  },
  {
    pattern: [8, null, 8, null],
    result: () => ({ kind: 'tool', key: 'tool-stick', count: 4, durability: 1 }),
    shapeless: true,
  },
  {
    pattern: [8, 8, 8, 8],
    result: () => ({ kind: 'block', id: 27, count: 1 }),
  },
];

const RECIPES_3 = [
  {
    pattern: [
      8, 8, 8,
      null, 8, null,
      null, 8, null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-wood-pick', count: 1, durability: 59 }),
  },
  {
    pattern: [
      8, 8, null,
      8, 8, null,
      null, 8, null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-wood-axe', count: 1, durability: 59 }),
  },
  {
    pattern: [
      null, 8, null,
      null, 8, null,
      null, 8, null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-stick', count: 4, durability: 1 }),
  },
  {
    pattern: [
      null, 8, null,
      null, 8, null,
      null, 'tool-stick', null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-wood-sword', count: 1, durability: 59 }),
  },
  {
    pattern: [
      8, 8, 8,
      null, 'tool-stick', null,
      null, 'tool-stick', null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-wood-pick', count: 1, durability: 59 }),
  },
  {
    pattern: [
      4, 4, 4,
      null, 'tool-stick', null,
      null, 'tool-stick', null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-stone-pick', count: 1, durability: 131 }),
  },
  {
    pattern: [
      4, null, null,
      4, null, null,
      null, 'tool-stick', null,
    ],
    result: () => ({ kind: 'tool', key: 'tool-stone-sword', count: 1, durability: 131 }),
  },
  {
    pattern: [
      7, 7, null,
      7, 7, null,
      null, null, null,
    ],
    result: () => ({ kind: 'block', id: 8, count: 4 }),
  },
  {
    pattern: [
      17, 17, null,
      17, 17, null,
      null, null, null,
    ],
    result: () => ({ kind: 'block', id: 17, count: 4 }),
  },
];

function tryShapeless(grid, recipe) {
  if (!recipe.shapeless) return false;
  const needed = {};
  for (const p of recipe.pattern) {
    if (p === null) continue;
    needed[p] = (needed[p] || 0) + 1;
  }
  const have = {};
  for (const g of grid) {
    if (!g) continue;
    if (g.kind !== 'block') return false;
    have[g.id] = (have[g.id] || 0) + 1;
  }
  for (const k of Object.keys(needed)) {
    if ((have[k] | 0) !== needed[k]) return false;
  }
  return true;
}

function trimPattern(grid, size) {
  let minR = size,
    maxR = -1,
    minC = size,
    maxC = -1;
  const rows = size;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c]) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }
  if (maxR < 0) return { grid: [], w: 0, h: 0 };
  const h = maxR - minR + 1;
  const w = maxC - minC + 1;
  const out = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      out.push(grid[r * size + c] || null);
    }
  }
  return { grid: out, w, h };
}

export function findRecipe(gridSlots, size) {
  const grid = gridSlots.map((s) => (s ? { ...s } : null));
  const recipes = size === 2 ? RECIPES_2 : RECIPES_3;

  for (const recipe of recipes) {
    if (recipe.shapeless && size === 2 && tryShapeless(grid, recipe)) {
      return recipe.result();
    }
    if (matchGrid(grid, recipe.pattern)) {
      return recipe.result();
    }
  }

  const trimmed = trimPattern(grid, size);
  if (trimmed.w === 0) return null;

  for (const recipe of recipes) {
    if (!recipe.offset && trimmed.w * trimmed.h !== recipe.pattern.length) continue;
    const pat = recipe.pattern;
    if (pat.length === trimmed.grid.length && matchGrid(trimmed.grid, pat)) {
      return recipe.result();
    }
  }

  return null;
}