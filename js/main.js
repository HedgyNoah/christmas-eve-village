import { createStore } from './state.js';
import { createAudioEngine } from './audio.js';
import { createVillageWorld } from './world.js';
import { createUI } from './ui.js';

function bootstrap() {
  const canvas = document.getElementById('village-canvas');
  if (!canvas) return;

  const store = createStore();
  const audio = createAudioEngine();
  const world = createVillageWorld({ canvas, store, audio });
  const ui = createUI({ store, world, audio });

  window.addEventListener('beforeunload', () => {
    ui.dispose();
    world.dispose();
    audio.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
