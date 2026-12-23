// Küçük ara dünyaların kaydı: ana biyomlar arasında 8–15 saniye görünürler. Her birinin kodu micro/<ad>.js dosyasındadır.
import { RainbowMicro } from './micro/rainbow.js';
import { BalloonsMicro } from './micro/balloons.js';
import ClockworkMicro from './micro/clockwork.js';

export const MICRO_CLASSES = {
  rainbow: RainbowMicro,
  balloons: BalloonsMicro,
  clockwork: ClockworkMicro,
};
