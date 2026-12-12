// Tab menüsü: 🗺️ Harita | 🌳 Geliştirmeler. Oyun durmaz (Nuri'nin tezgâhı gibi); menü açıkken imleç serbesttir.
// Geliştirmeler sekmesi: kategori sekmeleri, birbirine çizgiyle bağlı daireler (SkillTree.js) ve seçilen dairenin ayrıntısı.
// Tab ya da Esc kapatır; kapanınca bakış kontrolü geri gelir.
import { TREE_CATS, TREE, nodesOf, nodeState, canUnlock, fxText, FX_INFO, isRoot } from '../business/SkillTree.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// ızgara (x 0–7, y 0–4) → tuvalde yüzde
const PX = (x) => 9 + x * (82 / 7);
const PY = (y) => 13 + y * (75 / 4);
const coins = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

export class GameMenu {
  constructor(game, hud) {
    this.game = game;
    this.hud = hud;
    this.open = false;
    this.tab = 'map';
    this.cat = TREE_CATS[0].id;
    this.sel = null;
    this.root = document.getElementById('game-menu');
    if (!this.root) return;
    this.el = {
      tabs: this.root.querySelectorAll('[data-gtab]'),
      pages: this.root.querySelectorAll('[data-page]'),
      purse: this.root.querySelector('.gm-purse'),
      cats: this.root.querySelector('.gt-cats'),
      links: this.root.querySelector('.gt-links'),
      nodes: this.root.querySelector('.gt-nodes'),
      detail: this.root.querySelector('.gt-detail'),
    };
    game.bus.on('map:toggle', () => (this.open ? this.close() : this.show()));
    game.bus.on('menu:close', () => this.close());
    this.root.addEventListener('click', (e) => this._click(e));
    this.root.addEventListener('dblclick', (e) => {
      const n = e.target.closest('[data-node]');
      if (n) this._unlock(n.dataset.node);
    });
  }

  /** Menüyü aç (yalnızca oyun sürerken; Nuri/yolcu kartı açıkken açılmaz) */
  show() {
    const g = this.game;
    if (!this.root || this.open || !g.state.is('playing') || g.inside?.cursorMode) return;
    this.open = true;
    g.menuOpen = true;
    this.root.classList.remove('hidden');
    g.fps.exitLock();
    g.sfx.ui?.({ kind: 'click' });
    this._setTab(this.tab);
  }

  /** Menüyü kapat; oyun sürüyorsa bakış kontrolü geri gelir */
  close({ relock = true } = {}) {
    if (!this.open) return;
    const g = this.game;
    this.open = false;
    g.menuOpen = false;
    this.hud.mapOpen = false;
    this.root.classList.add('hidden');
    if (relock && g.state.is('playing')) g.fps.requestLock(g.renderer.domElement);
  }

  /** Her kare (UIController): bakiye değişince kese ve daire durumları yenilenir */
  update() {
    if (!this.open) return;
    const bal = Math.floor(this.game.biz.balance * 10);
    if (bal !== this._bal) {
      this._bal = bal;
      this.el.purse.textContent = `◆ ${coins(this.game.biz.balance)}`;
      if (this.tab === 'tree') this._renderTree();
    }
  }

  _setTab(tab) {
    this.tab = tab;
    for (const t of this.el.tabs) t.classList.toggle('on', t.dataset.gtab === tab);
    for (const p of this.el.pages) p.classList.toggle('hidden', p.dataset.page !== tab);
    this.el.purse.classList.toggle('hidden', tab !== 'tree');
    this.hud.mapOpen = tab === 'map';
    this._bal = null;
    if (tab === 'tree') this._renderTree();
  }

  _click(e) {
    const g = this.game;
    if (e.target.closest('[data-close]')) {
      g.sfx.ui?.({ kind: 'click' });
      this.close();
      return;
    }
    const t = e.target.closest('[data-gtab]');
    if (t) {
      if (t.dataset.gtab !== this.tab) {
        g.sfx.ui?.({ kind: 'click' });
        this._setTab(t.dataset.gtab);
      }
      return;
    }
    const c = e.target.closest('[data-cat]');
    if (c) {
      if (c.dataset.cat !== this.cat) {
        g.sfx.ui?.({ kind: 'click' });
        this.cat = c.dataset.cat;
        this.sel = null;
        this._renderTree();
      }
      return;
    }
    const u = e.target.closest('[data-unlock]');
    if (u) {
      this._unlock(u.dataset.unlock);
      return;
    }
    const n = e.target.closest('[data-node]');
    if (n && n.dataset.node !== this.sel) {
      g.sfx.ui?.({ kind: 'click' });
      this.sel = n.dataset.node;
      this._renderTree();
    }
  }

  /** Daireyi aç: ◆ düşer, kalıcı kayda yazılır, etkiler hemen geçerli olur */
  _unlock(id) {
    const g = this.game;
    if (!g.biz.unlockNode(id)) {
      g.sfx.invalid?.();
      return;
    }
    g.persistBusiness();
    g.sfx.chime?.();
    this.sel = id;
    this._just = id;
    for (const s of g.stops.stops) s.kiosk?.redraw(); // Nuri'nin tabelası yeni fiyatları gösterir
    g.inside.journalNote(TREE[id].icon, `Geliştirme: ${TREE[id].name}`, false, false);
    this._bal = null;
    this.update();
  }

  // ---------------------------------------------------------------------- çizim
  _renderTree() {
    const biz = this.game.biz;
    const owned = biz.tree;
    const bal = biz.balance;
    const cat = TREE_CATS.find((c) => c.id === this.cat) || TREE_CATS[0];
    const nodes = nodesOf(cat.id);
    if (!this.sel || TREE[this.sel]?.cat !== cat.id) this.sel = (nodes.find((n) => nodeState(n.id, owned, bal) === 'open') || nodes.find(isRoot)).id;
    // kategori sekmeleri: açılan / toplam, açılabilir daire varsa nokta
    this.el.cats.innerHTML = TREE_CATS.map((c) => {
      const ns = nodesOf(c.id);
      const got = ns.filter((n) => owned.includes(n.id)).length;
      const can = ns.some((n) => nodeState(n.id, owned, bal) === 'open');
      return `<div class="gt-cat${c.id === cat.id ? ' on' : ''}${can ? ' can' : ''}" data-cat="${c.id}" role="tab"><i>${c.icon}</i><span>${esc(c.name)}</span><small>${got}/${ns.length}</small></div>`;
    }).join('');
    // bağlantı çizgileri: iki ucu açık → pirinç; biri açık, diğeri açılabilir → kesik mavi; diğerleri soluk
    const lines = [];
    for (const n of nodes) for (const r of n.req) {
      const p = TREE[r];
      const a = owned.includes(r);
      const b = owned.includes(n.id);
      const cls = a && b ? 'on' : a && !b ? 'next' : '';
      lines.push(`<line class="${cls}" x1="${PX(p.x)}" y1="${PY(p.y)}" x2="${PX(n.x)}" y2="${PY(n.y)}"/>`);
    }
    this.el.links.innerHTML = lines.join('');
    // daireler + dal başlıkları (köklerin üstünde)
    this.el.nodes.innerHTML = nodes.map((n) => {
      const st = nodeState(n.id, owned, bal);
      const cost = st === 'owned' ? '✔' : st === 'locked' ? `🔒 ${coins(n.cost)}` : `${coins(n.cost)} ◆`;
      const head = isRoot(n) ? `<div class="gt-branch" style="left:${PX(n.x)}%;top:${PY(n.y)}%">${esc(cat.branches[n.branch])}</div>` : '';
      const cls = `gt-node ${st}${n.all ? ' peak' : ''}${n.id === this.sel ? ' sel' : ''}${n.id === this._just ? ' just' : ''}`;
      return `${head}<div class="${cls}" data-node="${n.id}" role="button" style="left:${PX(n.x)}%;top:${PY(n.y)}%"><span class="gn-ic">${n.icon}</span><small class="gn-cost">${cost}</small><b class="gn-nm">${esc(n.name)}</b></div>`;
    }).join('');
    this._just = null;
    this._renderDetail(TREE[this.sel], cat);
  }

  _renderDetail(n, cat) {
    const biz = this.game.biz;
    const owned = biz.tree;
    const chk = canUnlock(n.id, owned, biz.balance);
    const st = nodeState(n.id, owned, biz.balance);
    // etki satırları: bu dairenin etkisi; aynı türden başka açık daireler varsa (bu daireyle birlikte) toplam da yazar
    const fx = Object.entries(n.fx).map(([k, v]) => {
      const info = FX_INFO[k];
      const after = (biz.fx[k] ?? 0) + (owned.includes(n.id) ? 0 : v);
      const sum = Math.abs(after - v) > 1e-6 ? ` <em>toplam ${fxText(k, after)}</em>` : '';
      return `<span class="gd-row"><i>${info.icon}</i><span>${esc(info.label)}</span><b>${fxText(k, v)}</b>${sum}</span>`;
    }).join('');
    let foot;
    if (st === 'owned') foot = '<div class="gd-state ok">✔ Açıldı</div>';
    else if (chk.reason === 'locked') {
      const names = n.req.map((r) => `${TREE[r].icon} ${esc(TREE[r].name)}`);
      foot = `<div class="gd-state lock">🔒 Önce ${names.join(n.all ? ' ve ' : ' ya da ')}</div><div class="gd-buy off">${coins(n.cost)} ◆</div>`;
    } else if (st === 'poor') foot = `<div class="gd-state poor">◆ ${coins(biz.balance)} / ${coins(n.cost)}</div><div class="gd-buy off">${coins(n.cost)} ◆</div>`;
    else foot = `<div class="gd-buy" data-unlock="${n.id}" role="button">Aç · ${coins(n.cost)} ◆</div>`;
    const where = n.all ? 'Zirve' : cat.branches[n.branch];
    this.el.detail.innerHTML =
      `<div class="gd-head"><span class="gd-ic ${st}">${n.icon}</span><div><b>${esc(n.name)}</b><small>${cat.icon} ${esc(cat.name)} · ${esc(where)}</small></div></div>` +
      `<p class="gd-desc">${esc(n.desc)}</p><div class="gd-fx">${fx}</div>${foot}`;
  }
}
