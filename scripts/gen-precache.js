// Генерирует public/precache.json — список файлов для офлайн-режима (картинки формул, иконки)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const walk = (d) => fs.readdirSync(path.join(pub, d)).flatMap((f) => {
  const p = path.join(d, f);
  return fs.statSync(path.join(pub, p)).isDirectory() ? walk(p) : [p.split(path.sep).join('/')];
});
const files = ['img', 'icons'].filter((d) => fs.existsSync(path.join(pub, d))).flatMap(walk).sort();
fs.writeFileSync(path.join(pub, 'precache.json'), JSON.stringify({ version: Date.now(), files }));
console.log('precache:', files.length, 'files');
