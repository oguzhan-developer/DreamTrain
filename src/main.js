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

const fill = document.getElementById('loading-fill');
const text = document.getElementById('loading-text');
const errBox = document.getElementById('error-box');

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
    fill.style.width = '20%';
    await new Promise((r) => requestAnimationFrame(r));
    text.textContent = 'Dünyalar katlanıyor…';
    const game = new Game(document.getElementById('game-container'));
    fill.style.width = '60%';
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
    fill.style.width = '100%';
    await document.fonts?.ready;
    setTimeout(() => document.getElementById('loading').classList.remove('visible'), 250);
  } catch (err) {
    console.error(err);
    showError(`Oyun başlatılamadı: ${err.message}. Tarayıcınız WebGL desteklemiyor olabilir.`);
  }
}

boot();
