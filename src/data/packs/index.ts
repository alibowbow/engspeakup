import { everyday, food, shopping } from './town';
import { health, home, travel } from './living';
import { career, interview, school, service } from './work';
import { family, love, phone, social } from './people';
import { culture, hobby, opinion } from './play';
import { emergency, highStakes, money, story } from './trouble';

export const packed = [
  ...everyday, ...food, ...shopping, ...travel, ...health, ...home, ...money, ...phone, ...school, ...career, ...interview, ...service,
  ...social, ...love, ...family, ...hobby, ...culture, ...opinion, ...emergency, ...story, ...highStakes,
];
