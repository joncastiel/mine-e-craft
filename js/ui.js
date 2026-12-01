import { createItemIcon } from './textures.js';
import { findRecipe } from './crafting.js';
import { BLOCKS } from './blocks.js';
import { ITEM_META } from './items.js';

export class UI {
  constructor(root, handlers) {
    this.handlers = handlers;
    this.screens = {
      menu: root.querySelector('#screen-menu'),
      create: root.querySelector('#screen-create'),
      settings: root.querySelector('#screen-settings'),
      game: root.querySelector('#screen-game'),
    };
    this.hotbarEl = root.querySelector('#hotbar');
    this.invGrid = root.querySelector('#inv-grid');
    this.craft2 = root.querySelector('#craft-grid-2');
    this.craft3 = root.querySelector('#craft-grid-3');
    this.craftOut2 = root.querySelector('#craft-output-2');
    this.craftOut3 = root.querySelector('#craft-output-3');
    this.dialogPause = root.querySelector('#dialog-pause');
    this.dialogInv = root.querySelector('#dialog-inventory');
    this.worldNameInput = root.querySelector('#world-name');
    this.hudWorldName = root.querySelector('#hud-world-name');

    this.bindMenu(root);
    this.bindGame(root);
    this.loadSettings();
  }

  showScreen(name) {
    for (const [k, el] of Object.entries(this.screens)) {
      el.classList.toggle('screen--active', k === name);
    }
  }

  bindMenu(root) {
    root.querySelector('#btn-create-world').addEventListener('click', () => {
      this.worldNameInput.value = this.worldNameInput.value || 'Meu mundo';
      this.showScreen('create');
    });
    root.querySelector('#btn-settings').addEventListener('click', () => this.showScreen('settings'));
    root.querySelector('#btn-create-back').addEventListener('click', () => this.showScreen('menu'));
    root.querySelector('#btn-settings-back').addEventListener('click', () => {
      this.saveSettings();
      this.showScreen('menu');
    });
    root.querySelector('#btn-start-world').addEventListener('click', () => {
      const name = this.worldNameInput.value.trim() || 'Mundo sem nome';
      this.hudWorldName.textContent = name;
      this.handlers.onStartWorld(name);
    });

    ['setting-sensitivity', 'setting-volume', 'setting-invert-y'].forEach((id) => {
      root.querySelector(`#${id}`)?.addEventListener('change', () => this.saveSettings());
    });
  }

  bindGame(root) {
    const pause = () => {
      this.dialogPause.showModal();
      this.screens.game.classList.add('paused');
      this.handlers.onPause?.();
    };
    root.querySelector('#btn-pause').addEventListener('click', pause);
    root.querySelector('#btn-resume').addEventListener('click', () => {
      this.dialogPause.close();
      this.screens.game.classList.remove('paused');
      this.handlers.onResume?.();
    });
    root.querySelector('#btn-quit-world').addEventListener('click', () => {
      const ok = window.confirm('Sair do mundo? O progresso local do inventário será perdido ao criar outro mundo.');
      if (!ok) return;
      this.dialogPause.close();
      this.dialogInv.close();
      this.handlers.onQuit?.();
      this.showScreen('menu');
    });

    root.querySelector('#btn-inventory').addEventListener('click', () => this.openInventory());
    root.querySelector('#btn-craft-quick').addEventListener('click', () => this.openInventory());
    root.querySelector('#btn-close-inventory').addEventListener('click', () => this.dialogInv.close());

    root.querySelector('#btn-mine').addEventListener('click', () => this.handlers.onMine?.());
    root.querySelector('#btn-place').addEventListener('click', () => this.handlers.onPlace?.());
    const jumpBtn = root.querySelector('#btn-jump');
    jumpBtn.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        this.handlers.onJump?.();
      },
      { passive: false }
    );

    this.bindJoystick(root);
    this.bindLookTouch(root);
  }

  bindJoystick(root) {
    const base = root.querySelector('#joystick-move');
    const stick = root.querySelector('#joystick-stick');
    if (!base || !stick) return;

    const radius = 46;
    let pointerId = null;
    let centerX = 0;
    let centerY = 0;

    const resetStick = () => {
      stick.style.transform = 'translate(0px, 0px)';
      stick.classList.remove('joystick-stick--active');
      pointerId = null;
      this.handlers.onAnalog?.(0, 0);
    };

    const moveStick = (clientX, clientY) => {
      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const len = Math.hypot(dx, dy);
      if (len > radius) {
        dx = (dx / len) * radius;
        dy = (dy / len) * radius;
      }
      stick.style.transform = `translate(${dx}px, ${dy}px)`;
      stick.classList.add('joystick-stick--active');
      this.handlers.onAnalog?.(dx / radius, dy / radius);
    };

    const start = (e) => {
      if (pointerId !== null) return;
      e.preventDefault();
      const rect = base.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
      pointerId = e.pointerId ?? 1;
      base.setPointerCapture?.(e.pointerId);
      moveStick(e.clientX, e.clientY);
    };

    const move = (e) => {
      if (pointerId === null || (e.pointerId != null && e.pointerId !== pointerId)) return;
      e.preventDefault();
      moveStick(e.clientX, e.clientY);
    };

    const end = (e) => {
      if (e.pointerId != null && pointerId !== null && e.pointerId !== pointerId) return;
      resetStick();
    };

    base.addEventListener('pointerdown', start, { passive: false });
    base.addEventListener('pointermove', move, { passive: false });
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
    base.addEventListener('lostpointercapture', resetStick);
  }

  bindLookTouch(root) {
    const lookZone = root.querySelector('#touch-look');
    if (!lookZone) return;

    const lookTouches = new Map();

    const onLookTouchStart = (e) => {
      for (const t of e.changedTouches) {
        lookTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
    };

    const onLookTouchMove = (e) => {
      for (const t of e.changedTouches) {
        const prev = lookTouches.get(t.identifier);
        if (!prev) continue;
        const dx = t.clientX - prev.x;
        const dy = t.clientY - prev.y;
        this.handlers.onLook?.(dx, dy);
        lookTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
        e.preventDefault();
      }
    };

    const onLookTouchEnd = (e) => {
      for (const t of e.changedTouches) {
        lookTouches.delete(t.identifier);
      }
    };

    lookZone.addEventListener('touchstart', onLookTouchStart, { passive: false });
    lookZone.addEventListener('touchmove', onLookTouchMove, { passive: false });
    lookZone.addEventListener('touchend', onLookTouchEnd);
    lookZone.addEventListener('touchcancel', onLookTouchEnd);

    let lookPointerId = null;
    let lookLast = null;
    lookZone.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') return;
        lookPointerId = e.pointerId;
        lookLast = { x: e.clientX, y: e.clientY };
        lookZone.setPointerCapture(e.pointerId);
      },
      { passive: true }
    );
    lookZone.addEventListener('pointermove', (e) => {
      if (lookPointerId !== e.pointerId || !lookLast) return;
      this.handlers.onLook?.(e.clientX - lookLast.x, e.clientY - lookLast.y);
      lookLast = { x: e.clientX, y: e.clientY };
    });
    lookZone.addEventListener('pointerup', () => {
      lookPointerId = null;
      lookLast = null;
    });
  }

  getSettings() {
    const root = document.getElementById('app');
    return {
      sensitivity: parseFloat(root.querySelector('#setting-sensitivity').value) || 1,
      volume: parseFloat(root.querySelector('#setting-volume').value) || 0.7,
      invertY: root.querySelector('#setting-invert-y').checked,
    };
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem('minecraft-mobile-settings');
      if (!raw) return;
      const s = JSON.parse(raw);
      const root = document.getElementById('app');
      if (s.sensitivity) root.querySelector('#setting-sensitivity').value = s.sensitivity;
      if (s.volume != null) root.querySelector('#setting-volume').value = s.volume;
      root.querySelector('#setting-invert-y').checked = !!s.invertY;
    } catch {
      /* ignore */
    }
  }

  saveSettings() {
    localStorage.setItem('minecraft-mobile-settings', JSON.stringify(this.getSettings()));
    this.handlers.onSettingsChange?.(this.getSettings());
  }

  openInventory() {
    if (this.handlers.onPause) this.handlers.onPause();
    this.dialogInv.showModal();
    this.renderInventory();
    this.dialogInv.addEventListener(
      'close',
      () => {
        this.handlers.onResume?.();
      },
      { once: true }
    );
  }

  renderSlot(el, stack, onClick) {
    el.innerHTML = '';
    el.classList.toggle('slot-empty', !stack);
    if (!stack) {
      el.onclick = onClick ? () => onClick() : null;
      return;
    }
    const canvas = createItemIcon(stack);
    el.appendChild(canvas);
    if (stack.kind === 'block' && stack.count > 1) {
      const span = document.createElement('span');
      span.className = 'slot-count';
      span.textContent = stack.count;
      el.appendChild(span);
    }
    if (stack.kind === 'tool') {
      const meta = ITEM_META[stack.key];
      el.title = meta?.name || stack.key;
    } else if (stack.kind === 'block') {
      el.title = BLOCKS[stack.id]?.name || `Bloco ${stack.id}`;
    }
    el.onclick = onClick ? () => onClick() : null;
  }

  renderInventory() {
    const inv = this.handlers.getInventory?.();
    if (!inv) return;

    const makeGrid = (container, slots, slotRef) => {
      container.innerHTML = '';
      slots.forEach((stack, i) => {
        const slot = document.createElement('div');
        slot.className = 'inv-slot craft-slot';
        this.renderSlot(slot, stack, () => {
          inv.pickupOrSwap(slotRef, i);
          this.updateCraftResults(inv);
          this.renderInventory();
        });
        container.appendChild(slot);
      });
    };

    makeGrid(this.invGrid, inv.slots, inv.slots);
    makeGrid(this.craft2, inv.craft2, inv.craft2);
    makeGrid(this.craft3, inv.craft3, inv.craft3);

    this.updateCraftResults(inv);
  }

  updateCraftResults(inv) {
    const takeRecipe = (outputEl, grid, size, slotRef) => {
      const result = findRecipe(slotRef, size);
      outputEl.innerHTML = '';
      outputEl.className = 'craft-output craft-slot';
      if (!result) return;
      const stack =
        result.kind === 'block'
          ? { kind: 'block', id: result.id, count: result.count || 1 }
          : { kind: 'tool', key: result.key, durability: result.durability };
      this.renderSlot(outputEl, stack, () => {
        if (!inv.addStack(stack)) return;
        for (let i = 0; i < slotRef.length; i++) {
          const s = slotRef[i];
          if (!s) continue;
          if (s.kind === 'block') {
            s.count--;
            if (s.count <= 0) slotRef[i] = null;
          } else {
            slotRef[i] = null;
          }
        }
        this.updateCraftResults(inv);
        this.renderHotbar();
        this.renderInventory();
      });
    };
    takeRecipe(this.craftOut2, inv.craft2, 2, inv.craft2);
    takeRecipe(this.craftOut3, inv.craft3, 3, inv.craft3);
  }

  renderHotbar() {
    const inv = this.handlers.getInventory?.();
    if (!inv) return;
    this.hotbarEl.innerHTML = '';
    inv.hotbar.forEach((stack, i) => {
      const slot = document.createElement('div');
      slot.className = 'hotbar-slot' + (i === inv.selected ? ' hotbar-slot--selected' : '');
      this.renderSlot(slot, stack, () => {
        inv.selected = i;
        this.renderHotbar();
      });
      this.hotbarEl.appendChild(slot);
    });
  }
}