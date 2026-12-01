import { ITEM_META } from './items.js';

const HOTBAR = 9;
const INV_SIZE = 27;

export class Inventory {
  constructor() {
    this.hotbar = Array(HOTBAR).fill(null);
    this.slots = Array(INV_SIZE).fill(null);
    this.craft2 = Array(4).fill(null);
    this.craft3 = Array(9).fill(null);
    this.selected = 0;
    this.carried = null;
    this.giveStarterKit();
  }

  giveStarterKit() {
    this.addStack({ kind: 'block', id: 1, count: 16 });
    this.addStack({ kind: 'block', id: 8, count: 8 });
    this.addStack({ kind: 'tool', key: 'tool-wood-pick', durability: 59 });
    this.syncHotbarFromStart();
  }

  syncHotbarFromStart() {
    let i = 0;
    const all = [...this.slots.filter(Boolean)];
    for (const s of all.slice(0, HOTBAR)) {
      this.hotbar[i++] = { ...s };
    }
  }

  addStack(stack) {
    const copy = this.cloneStack(stack);
    if (copy.kind === 'block') {
      for (const arr of [this.hotbar, this.slots]) {
        for (let i = 0; i < arr.length; i++) {
          if (arr[i]?.kind === 'block' && arr[i].id === copy.id && arr[i].count < 64) {
            const space = 64 - arr[i].count;
            const move = Math.min(space, copy.count);
            arr[i].count += move;
            copy.count -= move;
            if (copy.count <= 0) return true;
          }
        }
      }
    }
    for (const arr of [this.hotbar, this.slots]) {
      for (let i = 0; i < arr.length; i++) {
        if (!arr[i]) {
          if (copy.kind === 'block' && copy.count > 64) {
            arr[i] = { kind: 'block', id: copy.id, count: 64 };
            copy.count -= 64;
          } else {
            arr[i] = this.cloneStack(copy);
            return true;
          }
        }
      }
    }
    return copy.count <= 0;
  }

  cloneStack(s) {
    if (!s) return null;
    if (s.kind === 'block') return { kind: 'block', id: s.id, count: s.count || 1 };
    if (s.kind === 'tool') {
      const meta = ITEM_META[s.key];
      return { kind: 'tool', key: s.key, durability: s.durability ?? meta?.durability ?? 1 };
    }
    return { ...s };
  }

  getSelectedStack() {
    return this.hotbar[this.selected] ? this.cloneStack(this.hotbar[this.selected]) : null;
  }

  selectedIsPlaceableBlock() {
    const s = this.hotbar[this.selected];
    return s?.kind === 'block' && s.count > 0;
  }

  selectedToolMeta() {
    const s = this.hotbar[this.selected];
    if (s?.kind !== 'tool') return null;
    return ITEM_META[s.key] || null;
  }

  consumeSelectedBlock() {
    const s = this.hotbar[this.selected];
    if (!s || s.kind !== 'block' || s.count <= 0) return false;
    s.count--;
    if (s.count <= 0) this.hotbar[this.selected] = null;
    return true;
  }

  damageSelectedTool(amount = 1) {
    const s = this.hotbar[this.selected];
    if (!s || s.kind !== 'tool') return;
    s.durability -= amount;
    if (s.durability <= 0) this.hotbar[this.selected] = null;
  }

  pickupOrSwap(slotRef, index) {
    const target = slotRef[index];
    if (!this.carried) {
      if (target) {
        this.carried = this.cloneStack(target);
        slotRef[index] = null;
      }
      return;
    }
    if (!target) {
      slotRef[index] = this.cloneStack(this.carried);
      this.carried = null;
      return;
    }
    if (target.kind === 'block' && this.carried.kind === 'block' && target.id === this.carried.id) {
      const space = 64 - target.count;
      const move = Math.min(space, this.carried.count);
      target.count += move;
      this.carried.count -= move;
      if (this.carried.count <= 0) this.carried = null;
      return;
    }
    const tmp = this.cloneStack(target);
    slotRef[index] = this.cloneStack(this.carried);
    this.carried = tmp;
  }
}