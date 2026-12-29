import { BRAND } from '../../lib/brand';
import { channels, isPale, roomTitle, sleeveTitle } from '../../lib/room';
import { designs, drawSleeve } from './sleeve';

/**
 * A 1080 × 1920 picture of someone's room with their favourites under it, for
 * stories and messages. Everything on it is drawn from titles: no stills. The
 * address is there, small, and nothing asks anyone to sign up.
 */
export function drawPostcard({ stage, room, sleeves, address }) {
  const card = document.createElement('canvas');
  card.width = 1080;
  card.height = 1920;
  const g = card.getContext('2d');
  const picture = stage.portrait(sleeves[0], 'my favourite');

  const rgb = channels(room.wall);
  const pale = isPale(room.wall);
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const deeper = rgb.map((v) => Math.round(Math.min(1, Math.max(0, (grey + (v - grey) * 1.55) * 0.7)) * 255));
  const ink = pale ? '#2a1712' : '#fff1dc';
  g.fillStyle = pale ? room.wall : `rgb(${deeper})`;
  g.fillRect(0, 0, 1080, 1920);

  g.fillStyle = ink;
  g.textAlign = 'left';
  const name = roomTitle(room.name);
  let size = 138;
  do g.font = `${size--}px Caprasimo, Georgia, serif`;
  while (g.measureText(name).width > 960);
  g.fillText(name, 58, 330);

  const w = 1920 * 0.862;
  const h = 1080 * 0.835;
  const tall = (1080 * h) / w;
  g.drawImage(picture, 1920 * 0.113, 0, w, h, 0, 392, 1080, tall);

  const y = 392 + tall + 62;
  const titles = sleeves.map((s) => sleeveTitle(s.title));
  const art = designs(titles);
  sleeves.forEach((s, i) => {
    const at = i === 0 ? [60, y, 476] : [560 + ((i - 1) % 2) * 241, y + ((i - 1) >> 1) * 241, 235];
    drawSleeve(g, ...at, titles[i], s.score, art[i]);
  });

  g.fillStyle = ink;
  g.font = '58px "Gochi Hand", cursive';
  g.textAlign = 'left';
  g.fillText('my five, for now', 62, y + 566);
  g.textAlign = 'right';
  g.font = '400 42px Caprasimo, Georgia, serif';
  g.fillText(BRAND.name, 1020, y + 548);
  g.font = '34px "Gochi Hand", cursive';
  g.fillText(address, 1020, y + 592);
  return card;
}
