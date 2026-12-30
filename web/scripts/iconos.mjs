/* Hace los iconos de la web con la marca de la aplicación: node scripts/iconos.mjs */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), brand = path.join(web, "../windows/brand"), app = path.join(web, "src/app");
const mark = path.join(brand, "marca.svg"), tiny = path.join(brand, "marca-16.svg");
/** El dibujo de 16 px va aparte: a ese tamaño la marca normal se emborrona. */
const draw = (size) => { const [file, base] = size <= 16 ? [tiny, 16] : [mark, 64]; return sharp(readFileSync(file), { density: (72 * size) / base }).resize(size, size).png().toBuffer(); };

copyFileSync(mark, path.join(web, "public/brand/marca.svg")); copyFileSync(mark, path.join(app, "icon.svg"));

const sizes = [16, 32, 48], images = await Promise.all(sizes.map(draw)), head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
sizes.forEach((size, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = size; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(images[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += images[i].length; });
writeFileSync(path.join(app, "favicon.ico"), Buffer.concat([head, ...images]));

// iOS pinta de negro lo transparente y recorta las esquinas: el fondo va entero.
const back = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><defs><radialGradient id="h"><stop offset="0" stop-color="#0b8f6c" stop-opacity=".75"/><stop offset="1" stop-color="#0b8f6c" stop-opacity="0"/></radialGradient></defs><rect width="180" height="180" fill="#04191b"/><rect width="180" height="180" fill="url(#h)"/></svg>');
writeFileSync(path.join(app, "apple-icon.png"), await sharp(back).composite([{ input: await draw(124), top: 29, left: 28 }]).png().toBuffer());
// Android y buscadores. Con margen, porque Android puede recortarlo en círculo.
for (const size of [192, 512]) writeFileSync(path.join(web, `public/brand/icono-${size}.png`), await sharp(await sharp(back, { density: (72 * size) / 180 }).resize(size, size).png().toBuffer()).composite([{ input: await draw(Math.round(size * 0.58)) }]).png().toBuffer());
console.log("Iconos listos");
