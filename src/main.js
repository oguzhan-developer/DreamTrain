// Giriş noktası.
import '@fontsource/cinzel/700.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/900.css';
import '../styles/main.css';
import '../styles/menu.css';
import '../styles/hud.css';
import '../styles/animations.css';
import { Game } from './core/Game.js';
import { UIController } from './ui/UIController.js';
import { DebugSystem } from './systems/DebugSystem.js';
import { preloadModels } from './core/AssetManager.js';
import { CAR_MODELS } from './interior/CarBuilder.js';

const fill = document.getElementById('loading-fill');
const text = document.getElementById('loading-text');
const errBox = document.getElementById('error-box');
const screen = document.getElementById('loading');
/** İlerleme (0..1): çubuk dolar, küçük tren raylarda ilerler */
const setP = (p) => {
  fill.style.width = `${Math.round(p * 100)}%`;
  screen.style.setProperty('--p', p);
};

function showError(msg) {
  errBox.textContent = msg;
  errBox.classList.remove('hidden');
}

window.addEventListener('error', (e) => {
  console.error(e.error || e.message);
  showError(`Beklenmeyen hata: ${e.message}`);
});
window.addEventListener('unhandledrejection', (e) => console.error('[Promise]', e.reason));

async function boot() {
  try {
    setP(0.2);
    await new Promise((r) => setTimeout(r, 0));
    text.textContent = 'Dünyalar katlanıyor…';
    await preloadModels(CAR_MODELS);
    const game = new Game(document.getElementById('game-container'));
    setP(0.6);
    new UIController(game);
    new DebugSystem(game);
    text.textContent = 'Tren ısınıyor…';
    game.start();
    // Gölgelendiricileri önceden derle (ilk karede takılmayı azaltır)
    try {
      await game.renderer.renderer.compileAsync(game.scene, game.camera);
    } catch {
      /* desteklenmiyorsa atla */
    }
    setP(1);
    await document.fonts?.ready;
    setTimeout(() => {
      screen.classList.add('leaving'); // yumuşak sönme
      setTimeout(() => screen.classList.remove('visible', 'leaving'), 750);
    }, 650);
  } catch (err) {
    console.error(err);
    showError(`Oyun başlatılamadı: ${err.message}. Tarayıcınız WebGL desteklemiyor olabilir.`);
  }
}

boot();
