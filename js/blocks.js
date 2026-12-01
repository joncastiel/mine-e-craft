/** 32 tipos de bloco (id 1–32). 0 = ar */
export const BLOCKS = [
  null,
  { id: 1, name: 'Grama', solid: true, hardness: 0.6, drop: 1, topColor: '#5a9e3a', sideColor: '#6b4423', bottomColor: '#5c4033' },
  { id: 2, name: 'Terra', solid: true, hardness: 0.5, drop: 2, color: '#5c4033' },
  { id: 3, name: 'Pedra', solid: true, hardness: 1.5, drop: 3, color: '#7a7a7a', tool: 'pickaxe' },
  { id: 4, name: 'Pedregulho', solid: true, hardness: 2, drop: 4, color: '#6b6b6b', tool: 'pickaxe' },
  { id: 5, name: 'Areia', solid: true, hardness: 0.5, drop: 5, color: '#d4c4a0' },
  { id: 6, name: 'Cascalho', solid: true, hardness: 0.6, drop: 6, color: '#8a8580' },
  { id: 7, name: 'Tronco', solid: true, hardness: 2, drop: 7, color: '#4a3728', bark: '#3d2e22' },
  { id: 8, name: 'Tábuas', solid: true, hardness: 2, drop: 8, color: '#b8945f' },
  { id: 9, name: 'Folhas', solid: true, hardness: 0.2, drop: 0, color: '#2d5a27', transparent: true },
  { id: 10, name: 'Vidro', solid: true, hardness: 0.3, drop: 0, color: '#aad4e8', transparent: true },
  { id: 11, name: 'Carvão', solid: true, hardness: 3, drop: 11, color: '#3a3a3a', ore: true, tool: 'pickaxe' },
  { id: 12, name: 'Minério Ferro', solid: true, hardness: 3, drop: 12, color: '#8b7355', ore: true, tool: 'pickaxe' },
  { id: 13, name: 'Minério Ouro', solid: true, hardness: 3, drop: 13, color: '#c9b458', ore: true, tool: 'pickaxe' },
  { id: 14, name: 'Minério Diamante', solid: true, hardness: 3, drop: 14, color: '#4dd4e8', ore: true, tool: 'pickaxe' },
  { id: 15, name: 'Bedrock', solid: true, hardness: -1, drop: 0, color: '#2a2a2a', unbreakable: true },
  { id: 16, name: 'Neve', solid: true, hardness: 0.1, drop: 16, color: '#f0f8ff' },
  { id: 17, name: 'Tijolo', solid: true, hardness: 2, drop: 17, color: '#8b4513' },
  { id: 18, name: 'Argila', solid: true, hardness: 0.6, drop: 18, color: '#9a7b5c' },
  { id: 19, name: 'Gelo', solid: true, hardness: 0.5, drop: 19, color: '#b8e4f0', transparent: true },
  { id: 20, name: 'Musgo', solid: true, hardness: 2, drop: 20, color: '#4a5d3a' },
  { id: 21, name: 'Arenito', solid: true, hardness: 0.8, drop: 21, color: '#d9c078' },
  { id: 22, name: 'Rocha Vermelha', solid: true, hardness: 0.5, drop: 22, color: '#6b2d2d' },
  { id: 23, name: 'Luz', solid: true, hardness: 0.3, drop: 23, color: '#ffe566', emissive: true },
  { id: 24, name: 'Lã Branca', solid: true, hardness: 0.8, drop: 24, color: '#f5f5f5' },
  { id: 25, name: 'Lã Vermelha', solid: true, hardness: 0.8, drop: 25, color: '#c42b2b' },
  { id: 26, name: 'Obsidiana', solid: true, hardness: 50, drop: 26, color: '#1a0a2e', tool: 'pickaxe' },
  { id: 27, name: 'Mesa Craft', solid: true, hardness: 2.5, drop: 27, color: '#8b6914' },
  { id: 28, name: 'Fornalha', solid: true, hardness: 3.5, drop: 28, color: '#555' },
  { id: 29, name: 'Escadas', solid: true, hardness: 2, drop: 29, color: '#9a7a4a' },
  { id: 30, name: 'Terra Arada', solid: true, hardness: 0.6, drop: 30, color: '#4a3020' },
  { id: 31, name: 'Pedra Musgo', solid: true, hardness: 2, drop: 31, color: '#5a6b52' },
  { id: 32, name: 'Quartzo', solid: true, hardness: 2, drop: 32, color: '#ece6e0' },
];

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 48;
export const SEA_LEVEL = 22;

export function getBlock(id) {
  return BLOCKS[id] ?? null;
}

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}