// Génère icône, splash, favicon et icône adaptative Android (dégradé + wordmark "Stationz").
// Usage : npm run assets   (nécessite la devDependency `sharp`)
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const out = new URL('../assets/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const GRAD = ['#D9480F', '#C2185B', '#6D28D9'];
const FONT = "font-family=\"Inter, 'DejaVu Sans', Arial, sans-serif\" font-weight=\"900\"";

const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${GRAD[0]}"/><stop offset="0.55" stop-color="${GRAD[1]}"/><stop offset="1" stop-color="${GRAD[2]}"/>
</linearGradient></defs>`;

const wordmark = (size, fill = '#FFFFFF', cx = 512, cy = 512) =>
  `<text x="${cx}" y="${cy}" ${FONT} font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central" letter-spacing="-4">Stationz</text>`;
// Barre "ligne d'arrivée" sous le mot
const bar = (w, y, fill = '#FFFFFF', cx = 512) =>
  `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="26" rx="13" fill="${fill}" opacity="0.9"/>`;

const svg = (body, size = 1024) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}${body}</svg>`);

const jobs = [
  // Icône iOS / générale (pleine, sans transparence)
  ['icon.png', svg(`<rect width="1024" height="1024" fill="url(#g)"/>${wordmark(190)}${bar(560, 640)}`), 1024],
  // Adaptive Android : zone sûre centrale (66 %) -> texte plus petit
  ['android-icon-foreground.png', svg(`${wordmark(138)}${bar(400, 600)}`), 1024],
  ['android-icon-background.png', svg(`<rect width="1024" height="1024" fill="url(#g)"/>`), 1024],
  ['android-icon-monochrome.png', svg(`${wordmark(138, '#000000')}${bar(400, 600, '#000000')}`), 1024],
  // Splash : logo blanc sur transparent (fond défini par la couleur du plugin splash)
  ['splash-icon.png', svg(`${wordmark(190)}${bar(560, 640)}`), 1024],
  // Favicon web : "S" sur dégradé
  ['favicon.png', svg(`<rect width="1024" height="1024" rx="220" fill="url(#g)"/>${wordmark(720, '#FFFFFF', 512, 540).replace('>Stationz<', '>S<')}`), 48],
];

for (const [name, buf, size] of jobs) {
  await sharp(buf, { density: 144 }).resize(size, size).png().toFile(out + name);
  console.log('généré', name);
}
