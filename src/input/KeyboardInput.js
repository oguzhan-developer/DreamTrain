// Klavye girişi — eylem tabanlı, yeniden atanabilir tuşlar. event.code kullanılır (klavye düzeninden bağımsız).
import { DEFAULT_KEYS } from '../config/gameConfig.js';

export const KEY_NAMES = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Boşluk', Escape: 'Esc', Enter: 'Enter',
  ShiftLeft: 'Sol Shift', ShiftRight: 'Sağ Shift', ControlLeft: 'Sol Ctrl', ControlRight: 'Sağ Ctrl', Tab: 'Tab',
};

export function keyLabel(code) {
  if (!code) return '—';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

export class KeyboardInput {
  constructor(bus) {
    this.bus = bus;
    this.bindings = structuredClone(DEFAULT_KEYS);
    this.down = new Set();
    this.enabled = true;
    this.capture = null; // yeniden atama modu: (code) => void
    this._onKeyDown = (e) => this.onKeyDown(e);
    this._onKeyUp = (e) => this.down.delete(e.code);
    this._onBlur = () => {
      this.down.clear();
      this.mouseDown = false;
    };
    this.mouseDown = false;
    this._onMouseDown = (e) => {
      if (e.button === 2) {
        // sağ tık: eldeki eşyayı yanındaki yerine (stand/koli) geri koy
        if (this.enabled && document.pointerLockElement) this.bus.emit('input', { action: 'putBack', code: 'Mouse2' });
        return;
      }
      if (e.button !== 0) return;
      this.mouseDown = true;
      if (this.enabled && document.pointerLockElement) this.bus.emit('input', { action: 'use', code: 'Mouse0' });
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouseDown = false;
    };
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('contextmenu', (e) => document.pointerLockElement && e.preventDefault());
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  setBindings(b) {
    if (!b) return;
    for (const k of Object.keys(DEFAULT_KEYS)) if (Array.isArray(b[k]) && b[k].length) this.bindings[k] = b[k].slice();
  }

  resetBindings() {
    this.bindings = structuredClone(DEFAULT_KEYS);
  }

  /** Bir eylemin birincil tuşunu değiştir (aynı tuş başka eylemdeyse oradan kaldırılır). */
  rebind(action, code) {
    for (const [a, codes] of Object.entries(this.bindings)) {
      if (a !== action) this.bindings[a] = codes.filter((c) => c !== code);
    }
    const list = this.bindings[action] || [];
    this.bindings[action] = [code, ...list.slice(1).filter((c) => c !== code)];
  }

  /** Eylemin tuşlarından biri basılı mı (yürüme gibi sürekli eylemler için). */
  isDown(action) {
    if (action === 'use') return this.mouseDown;
    const codes = this.bindings[action];
    if (!codes) return false;
    for (const c of codes) if (this.down.has(c)) return true;
    return false;
  }

  actionFor(code) {
    for (const [a, codes] of Object.entries(this.bindings)) if (codes.includes(code)) return a;
    return null;
  }

  onKeyDown(e) {
    if (this.capture) {
      e.preventDefault();
      const fn = this.capture;
      this.capture = null;
      fn(e.code);
      return;
    }
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const action = this.actionFor(e.code);
    if (!action) return;
    // Boşluk: oyunda (zıplama) varsayılan kaydırmayı engelle; menüde odaklı düğmenin Boşluk'la basılması bozulmasın
    const btn = e.target?.closest?.('button, [role="button"], a, summary');
    const nativeSpace = e.code === 'Space' && (!this.enabled || (!!btn && btn.offsetParent !== null)); // gizli ekranda odakta kalmış düğme sayılmaz
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'F3', 'Tab'].includes(e.code) && !nativeSpace) e.preventDefault();
    this.down.add(e.code);
    if (e.repeat) return;
    if (!this.enabled && action !== 'debug' && action !== 'mute') return;
    this.bus.emit('input', { action, code: e.code });
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
  }
}
