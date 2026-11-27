import { describe, it, expect } from 'vitest';
import { Tutorial, TUTORIAL_STEPS } from '../../src/interior/Tutorial.js';

const fakeSave = () => ({ data: {}, saved: 0, save() { this.saved++; } });

describe('İlk oyun ipuçları', () => {
  it('adımları sırayla gösterir, yapılan adım bir daha görünmez', () => {
    const save = fakeSave();
    const t = new Tutorial(save);
    expect(t.current().id).toBe(TUTORIAL_STEPS[0].id);
    t.complete('walk');
    expect(t.current().id).toBe('lever');
    expect(save.saved).toBe(1);
    expect(t.complete('walk')).toBe(false); // ikinci kez sayılmaz
  });

  it('sırası gelmeden yapılan adım da kalıcı olarak atlanır', () => {
    const save = fakeSave();
    const t = new Tutorial(save);
    t.complete('talk');
    for (const id of ['walk', 'lever', 'coal']) t.complete(id);
    expect(t.current()).toBe(null);
    // yeni oturum: aynı kayıtla hiç ipucu gösterilmez
    const t2 = new Tutorial(save);
    expect(t2.current()).toBe(null);
    t2.flash = 0;
    expect(t2.view()).toBe(null);
  });

  it('durak ipuçları yalnızca durak yaklaşınca ve öncelikli gösterilir', () => {
    const save = fakeSave();
    const t = new Tutorial(save);
    expect(t.current().id).toBe('walk');
    t.update(0, { stopSoon: true });
    expect(t.current().id).toBe('stopArm');
    t.complete('stopArm');
    t.update(0, { stopSoon: false, stopReady: true });
    expect(t.current().id).toBe('stopDepart');
    t.complete('stopDepart');
    t.update(0, { stopSoon: true, stopReady: true });
    expect(t.current().id).toBe('walk');
  });
});
