// Ayarlar: ses seviyeleri, grafik kalitesi, kamera sarsıntısı, FPS göstergesi ve tuş atamaları.
import { ACTION_LABELS } from '../config/gameConfig.js';
import { keyLabel } from '../input/KeyboardInput.js';

const $ = (id) => document.getElementById(id);

export class SettingsMenu {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
  }

  render() {
    const g = this.game;
    const s = g.save.data.settings;
    const vol = (key, label) => `<label>${label}<input type="range" min="0" max="100" value="${Math.round(s[key] * 100)}" data-vol="${key}"></label>`;
    const keys = Object.keys(ACTION_LABELS)
      .map((a) => `<label>${ACTION_LABELS[a]}<button class="keybtn" data-key="${a}">${keyLabel(g.input.bindings[a][0])}</button></label>`)
      .join('');
    $('settings-content').innerHTML = `
      <div class="group">Ses</div>
      ${vol('master', 'Ana ses')}${vol('music', 'Müzik')}${vol('sfx', 'Efektler')}${vol('ambient', 'Ambiyans')}
      <label>Sessiz<input type="checkbox" data-opt="muted" ${s.muted ? 'checked' : ''}></label>
      <div></div>
      <div class="group">Görüntü</div>
      <label>Grafik kalitesi<select data-opt="quality">
        ${['auto', 'low', 'medium', 'high'].map((q) => `<option value="${q}" ${s.quality === q ? 'selected' : ''}>${{ auto: 'Otomatik', low: 'Düşük', medium: 'Orta', high: 'Yüksek' }[q]}</option>`).join('')}
      </select></label>
      <label>Kamera sarsıntısı<input type="checkbox" data-opt="shake" ${s.shake !== false ? 'checked' : ''}></label>
      <label>FPS göstergesi<input type="checkbox" data-opt="showFps" ${s.showFps ? 'checked' : ''}></label>
      <label>Uyarlanabilir çözünürlük<input type="checkbox" data-opt="adaptive" ${s.adaptive !== false ? 'checked' : ''}></label>
      <label>Görüş açısı (FOV) <b data-fovval>${s.fov ?? 74}°</b><input type="range" min="60" max="100" value="${s.fov ?? 74}" data-fov="1"></label>
      <div></div>
      <div class="group">Erişilebilirlik</div>
      <label>Yazı boyutu<select data-opt="textSize">
        ${['small', 'normal', 'large'].map((q) => `<option value="${q}" ${(s.textSize || 'normal') === q ? 'selected' : ''}>${{ small: 'Küçük', normal: 'Normal', large: 'Büyük' }[q]}</option>`).join('')}
      </select></label>
      <label>Baş sallanması<input type="checkbox" data-opt="headBob" ${s.headBob !== false ? 'checked' : ''}></label>
      <label>Bakılan nesnenin adı<input type="checkbox" data-opt="showPrompt" ${s.showPrompt !== false ? 'checked' : ''}></label>
      <label>İpuçları<button class="keybtn" data-reset-tips="1">İpuçlarını sıfırla</button></label>
      <div class="group">Fare</div>
      <label>Hassasiyet<input type="range" min="20" max="300" value="${Math.round((s.mouse ?? 1) * 100)}" data-mouse="1"></label>
      <label>Y eksenini ters çevir<input type="checkbox" data-opt="invertY" ${s.invertY ? 'checked' : ''}></label>
      <div class="group">Kontroller</div>
      ${keys}`;
    const root = $('settings-content');
    root.querySelectorAll('[data-vol]').forEach((el) =>
      el.addEventListener('input', () => {
        s[el.dataset.vol] = Number(el.value) / 100;
        g.applySettings();
      }),
    );
    root.querySelectorAll('[data-vol]').forEach((el) => el.addEventListener('change', () => g.save.save()));
    root.querySelectorAll('[data-mouse]').forEach((el) =>
      el.addEventListener('input', () => {
        s.mouse = Number(el.value) / 100;
        g.applySettings();
        g.save.save();
      }),
    );
    root.querySelectorAll('[data-fov]').forEach((el) =>
      el.addEventListener('input', () => {
        s.fov = Number(el.value);
        root.querySelector('[data-fovval]').textContent = `${s.fov}°`;
        g.applySettings();
        g.save.save();
      }),
    );
    root.querySelectorAll('[data-reset-tips]').forEach((el) =>
      el.addEventListener('click', () => {
        g.save.data.tutorial = {};
        g.save.save();
        el.textContent = 'Sıfırlandı ✓';
      }),
    );
    root.querySelectorAll('[data-opt]').forEach((el) =>
      el.addEventListener('change', () => {
        const k = el.dataset.opt;
        s[k] = el.type === 'checkbox' ? el.checked : el.value;
        g.applySettings();
        g.save.save();
        this.ui.refreshFps();
      }),
    );
    root.querySelectorAll('[data-key]').forEach((el) =>
      el.addEventListener('click', () => {
        el.classList.add('waiting');
        el.textContent = 'Bir tuşa bas…';
        g.input.capture = (code) => {
          if (code !== 'Escape') {
            g.input.rebind(el.dataset.key, code);
            s.keys = structuredClone(g.input.bindings);
            g.save.save();
          }
          this.render();
        };
      }),
    );
  }

  resetKeys() {
    const g = this.game;
    g.input.resetBindings();
    g.save.data.settings.keys = null;
    g.save.save();
    this.render();
  }
}
