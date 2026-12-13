import { describe, it, expect } from 'vitest';
import { TREE_NODES, TREE, TREE_CATS, FX_KEYS, nodesOf, isRoot, canUnlock, nodeState, sanitizeTree, treeEffects, emptyEffects, fxMul, fxText, reqMet } from '../../src/business/SkillTree.js';
import { Business } from '../../src/business/Business.js';
import { defaultBusiness } from '../../src/business/BusinessConfig.js';
import { VENDOR_ITEMS, vendorPrice } from '../../src/interior/vendorItems.js';

describe('Geliştirme ağacı verisi', () => {
  it('onlarca daire, her biri bir sekmeye ve o sekmenin bir dalına ait', () => {
    expect(TREE_NODES.length).toBeGreaterThanOrEqual(50);
    const ids = new Set();
    for (const n of TREE_NODES) {
      expect(ids.has(n.id)).toBe(false);
      ids.add(n.id);
      const cat = TREE_CATS.find((c) => c.id === n.cat);
      expect(cat, n.id).toBeTruthy();
      if (n.branch !== 'peak') expect(cat.branches[n.branch], n.id).toBeTruthy();
      expect(n.cost).toBeGreaterThan(0);
      expect(n.desc.length).toBeGreaterThan(10);
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThanOrEqual(7);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeLessThanOrEqual(4);
    }
  });

  it('önkoşullar var olan ve aynı sekmedeki dairelerdir; döngü yok', () => {
    for (const n of TREE_NODES) for (const r of n.req) {
      expect(TREE[r], `${n.id} → ${r}`).toBeTruthy();
      expect(TREE[r].cat).toBe(n.cat);
    }
    // her daire köklerden başlayarak açılabilir (erişilebilirlik + döngüsüzlük)
    const all = sanitizeTree(TREE_NODES.map((n) => n.id));
    expect(all.length).toBe(TREE_NODES.length);
  });

  it('her sekmede en az 3 bağımsız kök, birden çok çocuklu bir merkez ve iki dalı birleştiren zirve var', () => {
    for (const c of TREE_CATS) {
      const nodes = nodesOf(c.id);
      expect(nodes.length).toBeGreaterThanOrEqual(10);
      expect(nodes.filter(isRoot).length).toBeGreaterThanOrEqual(3);
      const kids = (id) => nodes.filter((n) => n.req.includes(id)).length;
      expect(Math.max(...nodes.map((n) => kids(n.id)))).toBeGreaterThanOrEqual(3);
      const peak = nodes.find((n) => n.all);
      expect(peak, c.id).toBeTruthy();
      expect(new Set(peak.req.map((r) => TREE[r].branch)).size).toBe(2);
    }
  });

  it('daireler aynı konumda üst üste binmez', () => {
    for (const c of TREE_CATS) {
      const seen = new Set();
      for (const n of nodesOf(c.id)) {
        const k = `${n.x},${n.y}`;
        expect(seen.has(k), `${c.id} ${k}`).toBe(false);
        seen.add(k);
      }
    }
  });

  it('her etki anahtarı tanımlı ve her anahtarı en az bir daire kullanır', () => {
    const used = new Set();
    for (const n of TREE_NODES) for (const k of Object.keys(n.fx)) {
      expect(FX_KEYS, n.id).toContain(k);
      used.add(k);
    }
    for (const k of FX_KEYS) expect(used.has(k), k).toBe(true);
  });
});

describe('Açma kuralları', () => {
  it('kök her zaman açılabilir; bağlı daire önce bağlandığı daireyi ister', () => {
    expect(canUnlock('loco_fire1', [], 100).ok).toBe(true);
    expect(canUnlock('loco_fire2', [], 1000)).toMatchObject({ ok: false, reason: 'locked' });
    expect(canUnlock('loco_fire2', ['loco_fire1'], 1000).ok).toBe(true);
    expect(canUnlock('loco_fire1', ['loco_fire1'], 1000).reason).toBe('owned');
    expect(canUnlock('yok', [], 1000).reason).toBe('unknown');
  });

  it('bakiye yetmezse açılmaz', () => {
    expect(canUnlock('loco_fire1', [], 29)).toMatchObject({ ok: false, reason: 'balance', cost: 30 });
    expect(nodeState('loco_fire1', [], 29)).toBe('poor');
    expect(nodeState('loco_fire1', [], 30)).toBe('open');
    expect(nodeState('loco_fire2', [], 999)).toBe('locked');
    expect(nodeState('loco_fire1', ['loco_fire1'], 0)).toBe('owned');
  });

  it('zirve dairesi iki dalın da ucunu ister', () => {
    const peak = TREE.loco_master;
    expect(reqMet(peak, ['loco_fire3'])).toBe(false);
    expect(reqMet(peak, ['loco_fire3', 'loco_water2'])).toBe(true);
  });

  it('kayıt temizliği: bilinmeyen, yinelenen ve önkoşulu kopuk daireler atılır', () => {
    expect(sanitizeTree(null)).toEqual([]);
    expect(sanitizeTree(['x', 3, 'loco_fire2'])).toEqual([]);
    expect(sanitizeTree(['loco_fire2', 'loco_fire1', 'loco_fire1'])).toEqual(['loco_fire1', 'loco_fire2']);
    expect(sanitizeTree(['loco_master', 'loco_fire3'])).toEqual([]);
  });
});

describe('Etkiler', () => {
  it('boş ağaçta bütün etkiler 0 ve çarpanlar 1 (oyun dengesi değişmez)', () => {
    const fx = treeEffects([]);
    expect(fx).toEqual(emptyEffects());
    for (const k of FX_KEYS) expect(fxMul(fx, k)).toBe(1);
  });

  it('etkiler toplanır; indirim çarpanı alttan sınırlı', () => {
    const fx = treeEffects(['loco_fire1', 'loco_fire2', 'loco_fire3']);
    expect(fx.coalDrain).toBeCloseTo(-0.15);
    expect(fxMul(fx, 'coalDrain')).toBeCloseTo(0.85);
    expect(fxMul({ coalDrain: -5 }, 'coalDrain')).toBe(0.1);
  });

  it('söndürücü daireleri kalktı (söndürücü hiç bitmiyordu); aynı kimlikler işe yarar ekipmana dönüştü, eski kayıt bozulmaz', () => {
    expect(FX_KEYS).not.toContain('extMax');
    expect(FX_KEYS).not.toContain('extRefill');
    expect(FX_KEYS).not.toContain('coalMax'); // Geniş kömürlük de işe yaramıyordu (40 küreklik depo hiç dolmuyor) → Pınar borusu
    expect(TREE.loco_bunker.fx).toEqual({ hoseLen: 6 }); // su borusu: kendiliğinden dolum yok, boru uzar
    expect(TREE.loco_bucket.fx).toEqual({ hoseFlow: 0.4 });
    expect(FX_KEYS).not.toContain('bucket');
    expect(FX_KEYS).not.toContain('stopWater');
    expect(TREE.capt_ext1.fx).toEqual({ teaServe: 1 });
    expect(TREE.capt_ext2.fx).toEqual({ blanketServe: 1 });
    expect(TREE.capt_legend.fx).not.toHaveProperty('extMax');
    const saved = ['capt_walk1', 'capt_run1', 'capt_run2', 'capt_ext1', 'capt_ext2', 'capt_medkit', 'capt_roll', 'capt_legend'];
    expect(sanitizeTree(saved).sort()).toEqual(saved.slice().sort());
    expect(treeEffects(['capt_ext1', 'capt_ext2']).teaServe).toBe(1);
    expect(fxText('teaServe', 1)).toBe('+1 yolcu');
  });

  it('etki metni', () => {
    expect(fxText('coalDrain', -0.04)).toBe('−%4');
    expect(fxText('topSpeed', 0.4)).toBe('+0,4 m/s');
    expect(fxText('hoseLen', 6)).toBe('+6 m');
    expect(fxText('hoseFlow', 0.4)).toBe('+%40');
    expect(fxText('tip', 1)).toBe('+1 ◆');
  });
});

describe('Nuri fiyatları', () => {
  const item = (id) => VENDOR_ITEMS.find((i) => i.id === id);
  it('ağaç boşken fiyatlar aynen', () => {
    expect(vendorPrice(item('tea'), 0, treeEffects([]))).toBe(1);
    expect(vendorPrice(item('coal'), 3, treeEffects([]))).toBe(5);
  });
  it('pazarlık: her ürün %3 ucuzlar (1 ◆ da)', () => {
    const fx = treeEffects(['trade_haggle1']);
    expect(vendorPrice(item('tea'), 0, fx)).toBe(0.97);
    expect(vendorPrice(item('medkit'), 0, fx)).toBe(1.94);
  });
  it('kömür toptancısı çuvalı, sabit fiyat tekrar alıştaki artışı ucuzlatır', () => {
    expect(vendorPrice(item('coal'), 0, treeEffects(['trade_haggle1', 'trade_coal1']))).toBe(3.88);
    const step = treeEffects(['trade_haggle1', 'trade_haggle2', 'trade_step']);
    expect(vendorPrice(item('medkit'), 2, step)).toBeLessThan(vendorPrice(item('medkit'), 2, treeEffects(['trade_haggle1', 'trade_haggle2'])));
  });
});

describe('İşletme bağlantısı', () => {
  it('daire ◆ ile açılır, kalıcı kayda yazılır, etkiler hemen uygulanır', () => {
    const b = new Business({ ...defaultBusiness(), balance: 200 });
    expect(b.tree).toEqual([]);
    expect(b.unlockNode('pax_fare2')).toBe(false); // önce bağlı daire
    expect(b.unlockNode('pax_fare1')).toBe(true);
    expect(b.balance).toBe(165);
    expect(b.fx.fare).toBeCloseTo(0.03);
    expect(b.unlockNode('pax_fare1')).toBe(false);
    const saved = b.toSave();
    expect(saved.tree).toEqual(['pax_fare1']);
    expect(new Business(saved).fx.fare).toBeCloseTo(0.03);
  });

  it('yatırım sefer defterine yazılmaz', () => {
    const b = new Business({ ...defaultBusiness(), balance: 100 });
    b.unlockNode('trade_haggle1');
    expect(Object.values(b.economy.ledger.expense).every((x) => x === 0)).toBe(true);
    expect(b.stats.invested).toBe(20);
  });

  it('itibar: kazanç büyür, kayıp küçülür', () => {
    const b = new Business({ ...defaultBusiness(), balance: 5000, reputation: 50 });
    for (const id of ['pax_smile', 'pax_rep1', 'pax_rep2']) expect(b.unlockNode(id)).toBe(true);
    expect(b.addReputation(1)).toBeCloseTo(1.2);
    expect(b.addReputation(-2)).toBeCloseTo(-1.5);
  });

  it('geç bilet tahsilatı oranı ağaca göre ayarlanır', () => {
    const b = new Business({ ...defaultBusiness(), balance: 500 });
    expect(b.tickets.lateRate).toBe(0.5);
    b.unlockNode('pax_fare1');
    b.unlockNode('pax_late');
    expect(b.tickets.lateRate).toBeCloseTo(0.7);
  });
});
