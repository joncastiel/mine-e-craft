import { Game } from './game.js';
import { UI } from './ui.js';
import { Inventory } from './inventory.js';

const app = document.getElementById('app');
const canvas = document.getElementById('game-canvas');

let inventory = new Inventory();
let game = null;
let settings = { sensitivity: 1, volume: 0.7, invertY: false };

function startWorld(name) {
  inventory = new Inventory();
  settings = ui.getSettings();
  ui.showScreen('game');
  document.getElementById('hud-world-name').textContent = name;

  if (!game) {
    game = new Game(canvas, {
      settings,
      inventory,
      onInventoryChange: () => ui.renderHotbar(),
    });
  } else {
    game.inventory = inventory;
    game.settings = settings;
  }

  try {
    game.start(name);
  } catch {
    ui.showScreen('menu');
    return;
  }
  ui.renderHotbar();
  requestAnimationFrame(() => game?.resize?.());
  localStorage.setItem('minecraft-mobile-last', JSON.stringify({ name, at: Date.now() }));
  setupContinueButton(name);
}

function setupContinueButton(name) {
  const btn = document.getElementById('btn-continue');
  btn.hidden = false;
  btn.textContent = `Continuar: ${name}`;
}

const ui = new UI(app, {
  getInventory: () => inventory,

  onSettingsChange(s) {
    settings = s;
    if (game) game.settings = settings;
  },

  onStartWorld: startWorld,

  onPause() {
    if (game) game.running = false;
  },

  onResume() {
    if (!game) return;
    game.running = true;
    game.lastTime = performance.now();
    requestAnimationFrame((t) => game.loop(t));
  },

  onQuit() {
    game?.stop();
    game = null;
  },

  onMine() {
    game?.mine();
    ui.renderHotbar();
  },

  onPlace() {
    game?.place();
    ui.renderHotbar();
  },

  onJump() {
    game?.jump();
  },

  onLook(dx, dy) {
    game?.look(dx, dy);
  },

  onMove(dir, active) {
    if (!game) return;
    const map = { forward: 'forward', back: 'back', left: 'left', right: 'right' };
    const key = map[dir];
    if (key) game.move[key] = active ? 1 : 0;
  },

  onAnalog(x, y, active = false) {
    if (!game) return;
    game.move.analogX = x;
    game.move.analogY = y;
    game.analogActive = active;
  },
});

settings = ui.getSettings();

try {
  const last = JSON.parse(localStorage.getItem('minecraft-mobile-last') || 'null');
  if (last?.name) {
    const btn = document.getElementById('btn-continue');
    btn.hidden = false;
    btn.textContent = `Continuar: ${last.name}`;
    btn.addEventListener('click', () => startWorld(last.name));
  }
} catch {
  /* ignore */
}

document.addEventListener('keydown', (e) => {
  if (!game?.running) return;
  const k = e.key.toLowerCase();
  if (k === 'w') game.move.forward = 1;
  if (k === 's') game.move.back = 1;
  if (k === 'a') game.move.left = 1;
  if (k === 'd') game.move.right = 1;
  if (k === ' ') {
    e.preventDefault();
    game.jump();
  }
  if (k === 'e') ui.openInventory();
});

document.addEventListener('keyup', (e) => {
  if (!game) return;
  const k = e.key.toLowerCase();
  if (k === 'w') game.move.forward = 0;
  if (k === 's') game.move.back = 0;
  if (k === 'a') game.move.left = 0;
  if (k === 'd') game.move.right = 0;
});

let mouseDown = false;
canvas.addEventListener('mousedown', () => {
  mouseDown = true;
});
window.addEventListener('mouseup', () => {
  mouseDown = false;
});
window.addEventListener('mousemove', (e) => {
  if (!game?.running || !mouseDown) return;
  game.look(e.movementX, e.movementY);
});

document.addEventListener('contextmenu', (e) => {
  if (app.querySelector('#screen-game.screen--active')) e.preventDefault();
});