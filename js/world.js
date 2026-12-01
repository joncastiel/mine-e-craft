import { BLOCKS, CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, getBlock, hashSeed } from './blocks.js';
import { mulberry32, smoothNoise2D } from './noise.js';

export class World {
  constructor(worldName) {
    this.name = worldName;
    this.seed = hashSeed(worldName || 'default');
    this.rand = mulberry32(this.seed);
    this.chunks = new Map();
    this.modified = new Map();
  }

  chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  getChunk(cx, cz, create = true) {
    const key = this.chunkKey(cx, cz);
    if (this.chunks.has(key)) return this.chunks.get(key);
    if (!create) return null;
    const chunk = this.generateChunk(cx, cz);
    this.chunks.set(key, chunk);
    return chunk;
  }

  generateChunk(cx, cz) {
    const data = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        const hNoise =
          smoothNoise2D(this.seed, wx, wz, 32) * 8 + smoothNoise2D(this.seed ^ 0x9e3779b9, wx, wz, 12) * 4;
        const height = Math.floor(SEA_LEVEL + hNoise);

        for (let y = 0; y < WORLD_HEIGHT; y++) {
          const idx = this.index(lx, y, lz);
          if (y === 0) {
            data[idx] = 15;
          } else if (y < height - 4) {
            data[idx] = 3;
            if (y < 8 && this.rand() < 0.02) data[idx] = 11;
            if (y < 12 && this.rand() < 0.008) data[idx] = 12;
            if (y < 6 && this.rand() < 0.003) data[idx] = 14;
          } else if (y < height) {
            data[idx] = 2;
          } else if (y === height) {
            data[idx] = height > SEA_LEVEL + 2 ? 1 : 5;
          } else if (y <= SEA_LEVEL) {
            data[idx] = 0;
          } else {
            data[idx] = 0;
          }
        }

        if (height > SEA_LEVEL + 3 && this.rand() < 0.02) {
          this.placeTree(data, lx, height + 1, lz);
        }
      }
    }

    const modKey = this.chunkKey(cx, cz);
    if (this.modified.has(modKey)) {
      const edits = this.modified.get(modKey);
      for (const [idx, bid] of edits) data[idx] = bid;
    }

    return { cx, cz, data };
  }

  placeTree(data, x, y, z) {
    const h = 4 + ((this.rand() * 2) | 0);
    for (let i = 0; i < h && y + i < WORLD_HEIGHT; i++) {
      const idx = this.index(x, y + i, z);
      if (idx >= 0) data[idx] = 7;
    }
    const top = y + h;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE) continue;
          const ny = top + dy;
          if (ny >= WORLD_HEIGHT) continue;
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && dy > -1) continue;
          const idx = this.index(nx, ny, nz);
          if (data[idx] === 0) data[idx] = 9;
        }
      }
    }
  }

  index(lx, y, lz) {
    return lx + CHUNK_SIZE * (y + WORLD_HEIGHT * lz);
  }

  worldToChunk(wx, wy, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return { cx, cz, lx, ly: wy, lz };
  }

  getBlock(wx, wy, wz, create = false) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    const { cx, cz, lx, ly, lz } = this.worldToChunk(wx, wy, wz);
    const chunk = this.getChunk(cx, cz, create);
    if (!chunk) return 0;
    return chunk.data[this.index(lx, ly, lz)] || 0;
  }

  ensureChunksAround(wx, wz, radius = 1) {
    const pcx = Math.floor(wx / CHUNK_SIZE);
    const pcz = Math.floor(wz / CHUNK_SIZE);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        this.getChunk(pcx + dx, pcz + dz);
      }
    }
  }

  setBlock(wx, wy, wz, id) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return false;
    const { cx, cz, lx, ly, lz } = this.worldToChunk(wx, wy, wz);
    const chunk = this.getChunk(cx, cz);
    const idx = this.index(lx, ly, lz);
    const def = getBlock(id);
    const cur = getBlock(chunk.data[idx]);
    if (cur?.unbreakable) return false;
    chunk.data[idx] = id;

    const modKey = this.chunkKey(cx, cz);
    if (!this.modified.has(modKey)) this.modified.set(modKey, new Map());
    this.modified.get(modKey).set(idx, id);
    return true;
  }

  unloadFarChunks(px, pz, keepRadius = 3) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    for (const key of [...this.chunks.keys()]) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - pcx) > keepRadius || Math.abs(cz - pcz) > keepRadius) {
        this.chunks.delete(key);
      }
    }
  }

  getLoadedChunkCoords(px, pz, radius = 2) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    const list = [];
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        list.push({ cx: pcx + dx, cz: pcz + dz });
      }
    }
    return list;
  }
}