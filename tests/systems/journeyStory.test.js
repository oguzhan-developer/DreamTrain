import { describe, it, expect } from 'vitest';
import { journeyStory } from '../../src/ui/GameOverScreen.js';

describe('Yolculuk özeti', () => {
  it('kısa yolculukta yalnızca mesafeyi anlatır', () => {
    expect(journeyStory({ distance: 120.7, biomesPassed: 0, passengers: 0, happyPassengers: 0 })).toBe('Bu yolculukta 120 m yol aldın.');
  });

  it('tüm parçaları virgül ve "ve" ile birleştirir', () => {
    const s = journeyStory({ distance: 1500, biomesPassed: 2, passengers: 9, happyPassengers: 7 });
    expect(s).toBe('Bu yolculukta 1.500 m yol aldın, 3 rüya diyarı gördün, 9 yolcu trene bindi ve 7 yolcuya yardım ettin.');
  });
});
