import { BRAND } from '../../lib/brand';
import { channels, isPale, roomTitle, sleeveTitle } from '../../lib/room';
import { designs, drawSleeve } from './sleeve';

/** The wall's own colour, a shade deeper unless it's pale. Returns the ink that reads on it. */
function paper(g, room) {
  const rgb = channels(room.wall);
  const pale = isPale(room.wall);
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const deeper = rgb.map((v) => Math.round(Math.min(1, Math.max(0, (grey + (v - grey) * 1.55) * 0.7)) * 255));
  g.fillStyle = pale ? room.wall : `rgb(${deeper})`;
  g.fillRect(0, 0, 1080, 1920);
  return pale ? '#2a1712' : '#fff1dc';
}

function heading(g, text, ink) {
  g.fillStyle = ink;
  g.textAlign = 'left';
  let size = 138;
  do g.font = `${size--}px Caprasimo, Georgia, serif`;
  while (g.measureText(text).width > 960);
  g.fillText(text, 58, 330);
}

/** The room, across the card. Returns how tall it came out. */
function band(g, picture) {
  const w = 1920 * 0.862;
  const h = 1080 * 0.835;
  const tall = (1080 * h) / w;
  g.drawImage(picture, 1920 * 0.113, 0, w, h, 0, 392, 1080, tall);
  return tall;
}

function signature(g, address, y) {
  g.textAlign = 'right';
  g.font = '400 42px Caprasimo, Georgia, serif';
  g.fillText(BRAND.name, 1020, y + 548);
  g.font = '34px "Gochi Hand", cursive';
  g.fillText(address, 1020, y + 592);
}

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

  const ink = paper(g, room);
  heading(g, roomTitle(room.name), ink);
  const y = 392 + band(g, picture) + 62;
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
  signature(g, address, y);
  return card;
}

/** Words over as many lines as they need, no more than `most`. Returns where the next line would go. */
function wrap(g, text, x, y, { width, leading, most }) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim();
    if (g.measureText(longer).width <= width || !lines[lines.length - 1]) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  if (lines.length > most) lines.splice(most - 1, lines.length, `${lines[most - 1]}…`);
  lines.forEach((line, i) => g.fillText(line, x, y + i * leading, width));
  return y + lines.length * leading;
}

/**
 * A 1080 × 1920 picture of a taste match, for whoever's room it was: the room,
 * the number, the video they agree on and the one to leave alone.
 */
export function drawResult({ stage, visit, comparison, title, guest, address }) {
  const { room, ratings } = visit;
  const { match, same, apart } = comparison;
  const card = document.createElement('canvas');
  card.width = 1080;
  card.height = 1920;
  const g = card.getContext('2d');
  const star = same?.loved ? same.id : ratings[0].id;
  const ink = paper(g, room);
  heading(g, room.name ? `${room.name} & ${guest || 'me'}` : guest ? `${guest} & you` : 'You & me', ink);
  const y = 392 + band(g, stage.portrait({ title: title(star) }, same?.loved ? 'we both loved it' : 'from the wall')) + 62;

  g.fillStyle = ink;
  g.textAlign = 'left';
  g.font = '250px Caprasimo, Georgia, serif';
  g.fillText(`${match}%`, 48, y + 190, 520);
  g.font = '76px "Gochi Hand", cursive';
  g.fillText('taste match', 62, y + 278);

  const name = title(star);
  drawSleeve(g, 640, y, 380, name, null, designs([name])[0]);
  g.font = '50px "Gochi Hand", cursive';
  if (same?.loved) {
    g.textAlign = 'center';
    g.fillText('we both loved it', 830, y + 446);
    g.textAlign = 'left';
  }
  if (apart) wrap(g, `we don’t talk about ${title(apart.id)}`, 62, y + 370, { width: 490, leading: 54, most: 4 });

  signature(g, address, y);
  return card;
}
