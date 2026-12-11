import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const templatePath = path.join(root, 'FITTRACK_Cinematic_Deck.template.html');
const outPath = path.join(root, 'FITTRACK_Cinematic_Deck.html');

const gym = fs.readFileSync(path.join(root, 'frontend', 'public', 'images', 'Dashboard image.webp'));
const hero = fs.readFileSync(path.join(root, 'assets', 'hero.jpg'));

let html = fs.readFileSync(templatePath, 'utf8');
html = html.replaceAll('__GYM__', `data:image/webp;base64,${gym.toString('base64')}`);
html = html.replaceAll('__HERO__', `data:image/jpeg;base64,${hero.toString('base64')}`);

fs.writeFileSync(outPath, html, 'utf8');
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log('Built:', outPath);
console.log('Size:', kb(fs.statSync(outPath).size));
console.log('Gym:', kb(gym.length), '| Hero:', kb(hero.length));
