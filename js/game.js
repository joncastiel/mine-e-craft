import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { World } from './world.js';
import { BLOCKS, CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, getBlock } from './blocks.js';
import { createBlockTexture } from './textures.js';
import { ITEM_META } from './items.js';

const BLOCK_GEOMETRY = new THREE.BoxGeometry(1, 1, 1);
const EYE_HEIGHT = 1.62;
const HEAD_OFFSET = 0.15;
const PLAYER_RADIUS = 0.32;
const GRAVITY = 26;
const JUMP_VELOCITY = 9.2;

export class Game {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.settings = options.settings;
    this.onInventoryChange = options.onInventoryChange;

    this.world = null;
    this.inventory = options.inventory;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.isMobile = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    const fogFar = this.isMobile ? 56 : 90;
    this.scene.fog = new THREE.Fog(0x87ceeb, 22, fogFar);

    const camFar = this.isMobile ? 72 : 120;
    this.camera = new THREE.PerspectiveCamera(this.isMobile ? 75 : 70, 1, 0.1, camFar);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isMobile ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x87ceeb);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight(0xffffff, 0.55);
    this.sun.position.set(30, 60, 20);
    this.scene.add(this.sun);

    this.chunkRadius = this.isMobile ? 2 : 3;
    this.chunksPerFrame = this.isMobile ? 1 : 2;
    this._chunkQueue = [];
    this._lastChunkPc = { x: NaN, z: NaN };
    this._chunkTick = 0;

    this.chunkMeshes = new Map();
    this.materialCache = new Map();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(0, 0);

    this.player = {
      x: 0.5,
      y: SEA_LEVEL + 6,
      z: 0.5,
      vy: 0,
      yaw: 0,
      pitch: 0,
      onGround: false,
      height: 1.7,
      speed: 6,
    };

    this.move = { forward: 0, back: 0, left: 0, right: 0, analogX: 0, analogY: 0 };
    this.analogActive = false;
    this.running = false;
    this.booting = false;
    this.lastTime = 0;
    this.groundedTimer = 0;
    this.highlight = null;

    this.boundResize = () => this.resize();
    window.addEventListener('resize', this.boundResize);
  }

  getMaterial(blockId, face) {
    const key = `${blockId}-${face}`;
    if (!this.materialCache.has(key)) {
      const tex = createBlockTexture(blockId, face);
      const block = getBlock(blockId);
      const map = tex
        ? new THREE.CanvasTexture(tex)
        : null;
      if (map) {
        map.magFilter = THREE.NearestFilter;
        map.minFilter = THREE.NearestFilter;
        map.needsUpdate = true;
      }
      const mat = new THREE.MeshLambertMaterial({
        map,
        color: map ? 0xffffff : 0x888888,
        transparent: !!block?.transparent,
        opacity: block?.transparent ? 0.85 : 1,
      });
      if (block?.emissive) {
        mat.emissive = new THREE.Color(0xffee88);
        mat.emissiveIntensity = 0.35;
      }
      this.materialCache.set(key, mat);
    }
    return this.materialCache.get(key);
  }

  buildChunkMesh(chunk) {
    const group = new THREE.Group();
    group.position.set(chunk.cx * CHUNK_SIZE, 0, chunk.cz * CHUNK_SIZE);

    const { data } = chunk;
    const neighborSolidLocal = (lx, y, lz) => {
      if (y < 0 || y >= WORLD_HEIGHT) return false;
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return false;
      const nid = data[this.world.index(lx, y, lz)];
      return nid !== 0 && !getBlock(nid)?.transparent;
    };

    const buckets = new Map();

    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let y = 0; y < WORLD_HEIGHT; y++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const id = data[this.world.index(lx, y, lz)];
          if (!id) continue;
          const vis =
            !neighborSolidLocal(lx + 1, y, lz) ||
            !neighborSolidLocal(lx - 1, y, lz) ||
            !neighborSolidLocal(lx, y + 1, lz) ||
            !neighborSolidLocal(lx, y - 1, lz) ||
            !neighborSolidLocal(lx, y, lz + 1) ||
            !neighborSolidLocal(lx, y, lz - 1);
          if (!vis) continue;
          if (!buckets.has(id)) buckets.set(id, []);
          buckets.get(id).push(lx + 0.5, y + 0.5, lz + 0.5);
        }
      }
    }

    const matrix = new THREE.Matrix4();
    for (const [id, coords] of buckets) {
      const count = coords.length / 3;
      const mesh = new THREE.InstancedMesh(BLOCK_GEOMETRY, this.getMaterial(id, 'side'), count);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      for (let i = 0; i < count; i++) {
        matrix.makeTranslation(coords[i * 3], coords[i * 3 + 1], coords[i * 3 + 2]);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
    }

    return group;
  }

  loadChunkMesh(cx, cz) {
    const key = `${cx},${cz}`;
    if (this.chunkMeshes.has(key)) return;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        this.world.getChunk(cx + dx, cz + dz);
      }
    }
    const chunk = this.world.getChunk(cx, cz);
    const mesh = this.buildChunkMesh(chunk);
    this.chunkMeshes.set(key, mesh);
    this.scene.add(mesh);
  }

  refreshChunksNearPlayer() {
    if (!this.world) return;
    this._chunkTick = (this._chunkTick || 0) + 1;
    const pcx = Math.floor(this.player.x / CHUNK_SIZE);
    const pcz = Math.floor(this.player.z / CHUNK_SIZE);
    const chunkMoved = pcx !== this._lastChunkPc.x || pcz !== this._lastChunkPc.z;
    if (!chunkMoved && this._chunkTick % 3 !== 0 && this._chunkQueue.length === 0) return;

    this._lastChunkPc = { x: pcx, z: pcz };
    const radius = this.chunkRadius;
    this.world.ensureChunksAround(this.player.x, this.player.z, radius);
    const coords = this.world.getLoadedChunkCoords(this.player.x, this.player.z, radius);
    const needed = new Set(coords.map((c) => `${c.cx},${c.cz}`));

    for (const { cx, cz } of coords) {
      const key = `${cx},${cz}`;
      if (this.chunkMeshes.has(key)) continue;
      const queued = this._chunkQueue.some((q) => q.cx === cx && q.cz === cz);
      if (!queued) this._chunkQueue.push({ cx, cz });
    }

    for (const [key, mesh] of [...this.chunkMeshes.entries()]) {
      if (!needed.has(key)) {
        this.scene.remove(mesh);
        mesh.traverse((o) => {
          if (o.geometry && o.geometry !== BLOCK_GEOMETRY) o.geometry.dispose();
        });
        this.chunkMeshes.delete(key);
      }
    }

    let built = 0;
    while (built < this.chunksPerFrame && this._chunkQueue.length > 0) {
      const next = this._chunkQueue.shift();
      if (!needed.has(`${next.cx},${next.cz}`)) continue;
      if (!this.chunkMeshes.has(`${next.cx},${next.cz}`)) {
        this.loadChunkMesh(next.cx, next.cz);
        built++;
      }
    }
  }

  rebuildChunkAt(wx, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const key = `${cx},${cz}`;
    const old = this.chunkMeshes.get(key);
    if (old) {
      this.scene.remove(old);
      this.chunkMeshes.delete(key);
    }
    const chunk = this.world.getChunk(cx, cz);
    const mesh = this.buildChunkMesh(chunk);
    this.chunkMeshes.set(key, mesh);
    this.scene.add(mesh);
  }

  findSolidTopY(wx, wz) {
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      const id = this.world.getBlock(wx, y, wz, true);
      const def = getBlock(id);
      if (def?.solid && !def.transparent) return y + 1;
    }
    return SEA_LEVEL + 1;
  }

  snapPlayerToGround() {
    const wx = Math.floor(this.player.x);
    const wz = Math.floor(this.player.z);
    const top = this.findSolidTopY(wx, wz);
    this.player.y = top + EYE_HEIGHT;
    this.player.vy = 0;
    this.player.onGround = true;
    this.groundedTimer = 0.16;
  }

  start(worldName) {
    this.stop();
    try {
      this.world = new World(worldName);
      this.player.x = 0.5;
      this.player.z = 0.5;
      this.player.yaw = 0;
      this.player.pitch = 0;
      this.chunkMeshes.clear();
      this.world.ensureChunksAround(this.player.x, this.player.z, 2);
      this.snapPlayerToGround();
      const pcx = Math.floor(this.player.x / CHUNK_SIZE);
      const pcz = Math.floor(this.player.z / CHUNK_SIZE);
      const radius = this.chunkRadius;
      const startCoords = this.world.getLoadedChunkCoords(this.player.x, this.player.z, radius);
      this._chunkQueue = startCoords
        .filter((c) => !(c.cx === pcx && c.cz === pcz))
        .map((c) => ({ cx: c.cx, cz: c.cz }));
      this.booting = this._chunkQueue.length > 0;
      const loadEl = document.getElementById('hud-loading');
      if (loadEl) loadEl.hidden = !this.booting;
      this.loadChunkMesh(pcx, pcz);
      this.move = { forward: 0, back: 0, left: 0, right: 0, analogX: 0, analogY: 0 };
      this.analogActive = false;
      this.running = true;
      this.lastTime = performance.now();
      requestAnimationFrame(() => {
        this.resize();
        this.updateCamera();
        this.renderer.render(this.scene, this.camera);
        requestAnimationFrame((t) => this.loop(t));
      });
    } catch (err) {
      console.error(err);
      alert('Não foi possível criar o mundo. Veja o console (F12) para detalhes.');
      this.running = false;
      throw err;
    }
  }

  stop() {
    this.running = false;
    for (const mesh of this.chunkMeshes.values()) {
      this.scene.remove(mesh);
    }
    this.chunkMeshes.clear();
    this.world = null;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    let w = Math.round(rect.width) || window.innerWidth;
    let h = Math.round(rect.height) || window.innerHeight;
    if (w < 2 || h < 2) {
      w = window.innerWidth;
      h = window.innerHeight;
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  updateCamera() {
    const p = this.player;
    const cy = Math.cos(p.pitch);
    this.camera.position.set(p.x, p.y + 0.15, p.z);
    const lookX = p.x + Math.sin(p.yaw) * cy;
    const lookY = p.y + 0.15 + Math.sin(p.pitch);
    const lookZ = p.z + Math.cos(p.yaw) * cy;
    this.camera.lookAt(lookX, lookY, lookZ);
  }

  blockSolid(wx, wy, wz) {
    const id = this.world.getBlock(wx, wy, wz, true);
    const def = getBlock(id);
    return !!(def?.solid && !def.transparent);
  }

  playerIntersectsSolid(px, py, pz, mode = 'full') {
    const minX = Math.floor(px - PLAYER_RADIUS);
    const maxX = Math.floor(px + PLAYER_RADIUS);
    const feet = py - EYE_HEIGHT;
    let minY;
    if (mode === 'horizontal') minY = Math.floor(feet + 0.12);
    else if (mode === 'up') minY = Math.floor(feet + 0.15);
    else if (mode === 'down') minY = Math.floor(feet - 0.4);
    else minY = Math.floor(feet - 0.02);
    const maxY = Math.floor(py + HEAD_OFFSET);
    const minZ = Math.floor(pz - PLAYER_RADIUS);
    const maxZ = Math.floor(pz + PLAYER_RADIUS);
    for (let bx = minX; bx <= maxX; bx++) {
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (this.blockSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  moveWithCollision(axis, delta) {
    const p = this.player;
    if (Math.abs(delta) < 1e-6) return;
    const step = Math.sign(delta);
    const limit = Math.abs(delta);
    const horiz = axis === 'x' || axis === 'z';
    const vertMode = delta > 0 ? 'up' : 'down';
    const collideMode = horiz ? 'horizontal' : vertMode;
    let moved = 0;
    const stepSize = horiz ? 0.08 : 0.06;

    while (moved + stepSize < limit) {
      const seg = Math.min(stepSize, limit - moved);
      if (axis === 'x') p.x += step * seg;
      else if (axis === 'z') p.z += step * seg;
      else p.y += step * seg;
      if (this.playerIntersectsSolid(p.x, p.y, p.z, collideMode)) {
        if (axis === 'x') p.x -= step * seg;
        else if (axis === 'z') p.z -= step * seg;
        else p.y -= step * seg;
        break;
      }
      moved += seg;
    }

    const rem = limit - moved;
    if (rem > 1e-6) {
      if (axis === 'x') p.x += step * rem;
      else if (axis === 'z') p.z += step * rem;
      else p.y += step * rem;
      if (this.playerIntersectsSolid(p.x, p.y, p.z, collideMode)) {
        if (axis === 'x') p.x -= step * rem;
        else if (axis === 'z') p.z -= step * rem;
        else p.y -= step * rem;
      }
    }
  }

  findGroundTopUnderPlayer() {
    const p = this.player;
    const feet = p.y - EYE_HEIGHT;
    const minX = Math.floor(p.x - PLAYER_RADIUS);
    const maxX = Math.floor(p.x + PLAYER_RADIUS);
    const minZ = Math.floor(p.z - PLAYER_RADIUS);
    const maxZ = Math.floor(p.z + PLAYER_RADIUS);
    const probe = Math.floor(feet + 0.05);
    let groundTop = -Infinity;
    for (let bx = minX; bx <= maxX; bx++) {
      for (let bz = minZ; bz <= maxZ; bz++) {
        for (let b = probe; b >= probe - 4; b--) {
          if (!this.blockSolid(bx, b, bz)) continue;
          groundTop = Math.max(groundTop, b + 1);
        }
      }
    }
    return groundTop > -Infinity ? groundTop : null;
  }

  isOnGround() {
    const p = this.player;
    if (p.vy > 3) return false;
    const groundTop = this.findGroundTopUnderPlayer();
    if (groundTop == null) return false;
    const feet = p.y - EYE_HEIGHT;
    const gap = feet - groundTop;
    return gap >= -0.05 && gap <= 0.55;
  }

  applyGroundContact(p) {
    const groundTop = this.findGroundTopUnderPlayer();
    if (groundTop == null) {
      p.onGround = false;
      return;
    }
    const feet = p.y - EYE_HEIGHT;
    const gap = feet - groundTop;
    if (gap <= 0.55 && p.vy <= 0.35) {
      if (gap > 0.008) {
        p.y = groundTop + EYE_HEIGHT;
      }
      if (gap <= 0.45) {
        p.vy = 0;
        p.onGround = true;
        this.groundedTimer = 0.16;
        return;
      }
    }
    if (p.vy > 0.5) {
      p.onGround = false;
    }
  }

  resolveVertical(p, prevY) {
    void prevY;

    if (p.vy > 0) {
      const head = p.y + HEAD_OFFSET;
      const minX = Math.floor(p.x - PLAYER_RADIUS);
      const maxX = Math.floor(p.x + PLAYER_RADIUS);
      const minZ = Math.floor(p.z - PLAYER_RADIUS);
      const maxZ = Math.floor(p.z + PLAYER_RADIUS);
      const ceilY = Math.floor(head + 0.05);
      for (let bx = minX; bx <= maxX; bx++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (!this.blockSolid(bx, ceilY, bz)) continue;
          p.y = ceilY - HEAD_OFFSET - 0.01;
          p.vy = 0;
          return;
        }
      }
    }
  }

  physics(dt) {
    const p = this.player;
    this.world.ensureChunksAround(p.x, p.z, 2);

    let strafe;
    let forward;
    const speed = p.speed;

    if (this.analogActive) {
      let sx = this.move.analogX;
      let sy = this.move.analogY;
      const len = Math.hypot(sx, sy);
      if (len > 1) {
        sx /= len;
        sy /= len;
      }
      strafe = -sx;
      forward = -sy;
    } else {
      strafe = this.move.right - this.move.left;
      forward = this.move.forward - this.move.back;
    }
    let dx = strafe * speed * dt;
    let dz = forward * speed * dt;

    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    const worldX = dx * cos + dz * sin;
    const worldZ = -dx * sin + dz * cos;

    this.moveWithCollision('x', worldX);
    this.moveWithCollision('z', worldZ);

    p.vy -= GRAVITY * dt;
    const prevY = p.y;
    this.moveWithCollision('y', p.vy * dt);
    this.resolveVertical(p, prevY);
    this.applyGroundContact(p);

    if (!p.onGround && this.groundedTimer > 0) {
      this.groundedTimer -= dt;
    }

    if (p.y < -5) {
      this.snapPlayerToGround();
    }

    this.refreshChunksNearPlayer();
  }

  raycastBlock(maxDist = 6) {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.far = maxDist;
    this.raycaster.near = 0.05;
    const meshes = [];
    for (const g of this.chunkMeshes.values()) {
      g.traverse((c) => {
        if (c.isInstancedMesh) meshes.push(c);
      });
    }
    if (meshes.length === 0) return null;
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (!hits.length || hits[0].distance > maxDist) return null;
    const hit = hits[0];
    const normal = hit.face?.normal?.clone();
    if (normal && hit.object) {
      normal.transformDirection(hit.object.matrixWorld);
      normal.normalize();
    } else if (normal) {
      normal.normalize();
    }

    let bx;
    let by;
    let bz;
    if (hit.instanceId !== undefined && hit.object.isInstancedMesh) {
      const inst = new THREE.Matrix4();
      hit.object.getMatrixAt(hit.instanceId, inst);
      const worldM = new THREE.Matrix4().multiplyMatrices(hit.object.matrixWorld, inst);
      const center = new THREE.Vector3().setFromMatrixPosition(worldM);
      bx = Math.floor(center.x);
      by = Math.floor(center.y);
      bz = Math.floor(center.z);
    } else if (normal) {
      bx = Math.floor(hit.point.x + normal.x * 0.45);
      by = Math.floor(hit.point.y + normal.y * 0.45);
      bz = Math.floor(hit.point.z + normal.z * 0.45);
    } else {
      return null;
    }

    const n = normal || new THREE.Vector3(0, 0, 0);
    const placeX = Math.floor(hit.point.x - n.x * 0.45);
    const placeY = Math.floor(hit.point.y - n.y * 0.45);
    const placeZ = Math.floor(hit.point.z - n.z * 0.45);
    const blockId = this.world.getBlock(bx, by, bz, true);
    return {
      break: { x: bx, y: by, z: bz },
      place: { x: placeX, y: placeY, z: placeZ },
      blockId,
    };
  }

  getMiningTime(blockId) {
    const block = getBlock(blockId);
    if (!block || block.unbreakable) return Infinity;
    const tool = this.inventory.selectedToolMeta();
    let speed = 1;
    if (block.tool === 'pickaxe' && tool?.type === 'pickaxe') {
      speed = tool.miningSpeed;
    } else if (tool?.type === 'pickaxe') {
      speed = tool.miningSpeed * 0.4;
    }
    return Math.max(0.15, (block.hardness || 1) / speed);
  }

  mine() {
    const hit = this.raycastBlock();
    if (!hit || !hit.blockId) return;
    const block = getBlock(hit.blockId);
    if (!block || block.unbreakable) return;

    const drop = block.drop ?? hit.blockId;
    if (drop > 0) {
      this.inventory.addStack({ kind: 'block', id: drop, count: 1 });
      this.onInventoryChange?.();
    }

    this.world.setBlock(hit.break.x, hit.break.y, hit.break.z, 0);
    this.rebuildChunkAt(hit.break.x, hit.break.z);
    const neighbors = [
      [hit.break.x + CHUNK_SIZE, hit.break.z],
      [hit.break.x - CHUNK_SIZE, hit.break.z],
      [hit.break.x, hit.break.z + CHUNK_SIZE],
      [hit.break.x, hit.break.z - CHUNK_SIZE],
    ];
    for (const [nx, nz] of neighbors) this.rebuildChunkAt(nx, nz);

    const tool = this.inventory.selectedToolMeta();
    if (tool?.type === 'pickaxe') this.inventory.damageSelectedTool(1);
  }

  place() {
    if (!this.inventory.selectedIsPlaceableBlock()) return;
    const hit = this.raycastBlock();
    if (!hit) return;
    const { x, y, z } = hit.place;
    const minX = Math.floor(this.player.x - PLAYER_RADIUS);
    const maxX = Math.floor(this.player.x + PLAYER_RADIUS);
    const footY = Math.floor(this.player.y - EYE_HEIGHT);
    const headY = Math.floor(this.player.y + HEAD_OFFSET);
    const minZ = Math.floor(this.player.z - PLAYER_RADIUS);
    const maxZ = Math.floor(this.player.z + PLAYER_RADIUS);
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ && y >= footY - 1 && y <= headY + 1) return;

    const stack = this.inventory.getSelectedStack();
    if (!stack) return;
    if (!this.world.setBlock(x, y, z, stack.id)) return;
    this.inventory.consumeSelectedBlock();
    this.onInventoryChange?.();
    this.rebuildChunkAt(x, z);
  }

  look(dx, dy) {
    const sens = (this.settings.sensitivity || 1) * 0.012;
    const inv = this.settings.invertY ? -1 : 1;
    this.player.yaw -= dx * sens;
    this.player.pitch -= dy * sens * inv;
    const lim = Math.PI / 2 - 0.05;
    this.player.pitch = Math.max(-lim, Math.min(lim, this.player.pitch));
  }

  jump() {
    if (!this.running || !this.world) return;
    const p = this.player;
    if (p.vy > 1.2) return;

    const grounded = p.onGround || this.isOnGround() || this.groundedTimer > 0;
    if (!grounded) return;

    p.vy = JUMP_VELOCITY;
    p.onGround = false;
    this.groundedTimer = 0;
  }

  loop(time) {
    if (!this.running) return;
    const dt = Math.min(0.05, (time - this.lastTime) / 1000);
    this.lastTime = time;

    if (this.booting && this._chunkQueue.length > 0) {
      let built = 0;
      while (built < this.chunksPerFrame && this._chunkQueue.length > 0) {
        const { cx, cz } = this._chunkQueue.shift();
        this.loadChunkMesh(cx, cz);
        built++;
      }
      if (this._chunkQueue.length === 0) {
        this.booting = false;
        const loadEl = document.getElementById('hud-loading');
        if (loadEl) loadEl.hidden = true;
      }
    }

    this.physics(dt);

    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }
}