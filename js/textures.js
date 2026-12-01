import { BLOCKS } from './blocks.js';
import { ITEM_META } from './items.js';

const cache = new Map();

function drawNoise(ctx, w, h, base, variance) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * variance;
    d[i] = Math.min(255, Math.max(0, base[0] + n));
    d[i + 1] = Math.min(255, Math.max(0, base[1] + n));
    d[i + 2] = Math.min(255, Math.max(0, base[2] + n));
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createBlockTexture(blockId, face = 'side') {
  const key = `b-${blockId}-${face}`;
  if (cache.has(key)) return cache.get(key);

  const block = BLOCKS[blockId];
  if (!block) return null;

  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  let color = block.color || block.sideColor || '#888';
  if (face === 'top' && block.topColor) color = block.topColor;
  if (face === 'bottom' && block.bottomColor) color = block.bottomColor;

  const rgb = hexToRgb(color);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  drawNoise(ctx, size, size, rgb, 28);

  if (block.ore) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect((Math.random() * 12) | 0, (Math.random() * 12) | 0, 3, 3);
    }
    ctx.fillStyle = block.id === 14 ? '#fff' : '#333';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect((Math.random() * 10 + 2) | 0, (Math.random() * 10 + 2) | 0, 2, 2);
    }
  }

  if (block.id === 7 && face !== 'top' && face !== 'bottom') {
    ctx.fillStyle = block.bark || '#3d2e22';
    ctx.fillRect(0, 0, 3, size);
    ctx.fillRect(size - 3, 0, 3, size);
  }

  if (block.id === 27) {
    ctx.fillStyle = '#c49a3c';
    ctx.fillRect(2, 2, 12, 12);
    ctx.strokeStyle = '#3d2817';
    ctx.strokeRect(2, 2, 12, 12);
  }

  const tex = canvas;
  cache.set(key, tex);
  return tex;
}

export function createItemIcon(stack) {
  const key = stack.kind === 'block' ? `i-b-${stack.id}` : `i-${stack.key}`;
  if (cache.has(key)) return cache.get(key);

  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (stack.kind === 'block') {
    const t = createBlockTexture(stack.id, 'side');
    if (t) ctx.drawImage(t, 0, 0, size, size);
  } else if (stack.kind === 'tool') {
    const meta = ITEM_META[stack.key];
    ctx.fillStyle = 'transparent';
    ctx.fillRect(0, 0, size, size);
    if (stack.key.includes('pick')) {
      ctx.fillStyle = stack.key.includes('iron') ? '#ccc' : stack.key.includes('stone') ? '#888' : '#8b5a2b';
      ctx.fillRect(6, 2, 4, 10);
      ctx.fillRect(4, 2, 8, 3);
    } else if (stack.key.includes('sword')) {
      ctx.fillStyle = stack.key.includes('iron') ? '#ddd' : stack.key.includes('stone') ? '#999' : '#a67c52';
      ctx.fillRect(7, 1, 2, 11);
      ctx.fillRect(5, 11, 6, 2);
    } else if (stack.key.includes('axe')) {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(6, 4, 4, 9);
      ctx.fillRect(8, 2, 5, 4);
    } else if (stack.key === 'tool-stick') {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(7, 4, 2, 10);
    } else {
      ctx.fillStyle = '#aaa';
      ctx.fillRect(4, 4, 8, 8);
    }
    if (meta) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.font = '8px sans-serif';
      ctx.fillText(meta.name[0], 2, 10);
    }
  }

  cache.set(key, canvas);
  return canvas;
}

export function getBlockMaterials(blockId) {
  const mats = {
    side: createBlockTexture(blockId, 'side'),
    top: createBlockTexture(blockId, 'top'),
    bottom: createBlockTexture(blockId, 'bottom'),
  };
  return mats;
}