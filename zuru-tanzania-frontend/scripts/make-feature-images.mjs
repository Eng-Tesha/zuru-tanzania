import { writeFileSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const root = resolve(fileURLToPath(import.meta.url), '..', '..');
const dir = resolve(root, 'src/assets');
mkdirSync(dir, { recursive: true });

const safetySvg = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600' viewBox='0 0 900 600'>
  <defs>
    <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0' stop-color='#16a34a'/><stop offset='1' stop-color='#ca8a04'/>
    </linearGradient>
  </defs>
  <rect width='900' height='600' fill='#0f172a'/>
  <circle cx='450' cy='300' r='170' fill='none' stroke='url(#g)' stroke-width='14' stroke-dasharray='14 18'/>
  <circle cx='450' cy='300' r='170' fill='none' stroke='url(#g)' stroke-width='14' stroke-dasharray='5 18' transform='rotate(45 450 300)'/>
  <circle cx='450' cy='300' r='170' fill='none' stroke='url(#g)' stroke-width='14' stroke-dasharray='5 18' transform='rotate(90 450 300)'/>
  <circle cx='450' cy='300' r='170' fill='none' stroke='url(#g)' stroke-width='14' stroke-dasharray='5 18' transform='rotate(135 450 300)'/>
  <circle cx='450' cy='300' r='170' fill='none' stroke='url(#g)' stroke-width='14' stroke-dasharray='5 18' transform='rotate(180 450 300)'/>
  <circle cx='450' cy='300' r='170' fill='#16a34a' opacity='.18'/>
  <circle cx='450' cy='300' r='26' fill='#16a34a'/>
  <text x='450' y='305' text-anchor='middle' fill='#fff' font-size='44' font-weight='800' font-family='system-ui'>119</text>
  <text x='450' y='555' text-anchor='middle' fill='#fff' font-size='34' font-weight='700' font-family='system-ui' opacity='.9'>EMERGENCY</text>
</svg>`;

const planSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600' viewBox='0 0 900 600'>
  <rect width='900' height='600' fill='#0f172a'/>
  <rect x='120' y='90' width='660' height='420' rx='28' fill='#1e293b' stroke='#334155' stroke-width='10'/>
  <rect x='180' y='150' width='540' height='300' rx='18' fill='#334155' stroke='#475569' stroke-width='6'/>
  <line x1='240' y1='230' x2='660' y2='230' stroke='#94a3b8' stroke-width='8'/>
  <line x1='240' y1='300' x2='660' y2='300' stroke='#94a3b8' stroke-width='8'/>
  <line x1='240' y1='370' x2='420' y2='370' stroke='#94a3b8' stroke-width='8'/>
  <circle cx='300' cy='190' r='34' fill='#f59e0b'/>
  <text x='300' y='196' text-anchor='middle' fill='#fff' font-size='34' font-weight='800' font-family='system-ui'>Plan</text>
  <circle cx='300' cy='190' r='34' fill='none' stroke='#f59e0b' stroke-width='6' stroke-dasharray='4 6'/>
  <circle cx='540' cy='320' r='34' fill='#16a34a'/>
  <text x='540' y='326' text-anchor='middle' fill='#fff' font-size='34' font-weight='800' font-family='system-ui'>Go</text>
  <circle cx='540' cy='320' r='34' fill='none' stroke='#16a34a' stroke-width='6' stroke-dasharray='4 6'/>
</svg>`;

const offlineSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600' viewBox='0 0 900 600'>
  <rect width='900' height='600' fill='#0f172a'/>
  <circle cx='450' cy='300' r='190' fill='none' stroke='#334155' stroke-width='12'/>
  <circle cx='450' cy='300' r='150' fill='#1e293b' stroke='#334155' stroke-width='12'/>
  <circle cx='450' cy='300' r='110' fill='#334155'/>
  <circle cx='450' cy='160' r='10' fill='#f59e0b'/>
  <circle cx='330' cy='250' r='9' fill='#16a34a'/>
  <circle cx='570' cy='350' r='9' fill='#16a34a'/>
  <circle cx='540' cy='150' r='9' fill='#16a34a'/>
  <circle cx='360' cy='430' r='9' fill='#16a34a'/>
  <rect x='380' y='420' width='140' height='40' rx='10' fill='#16a34a' stroke='#059669' stroke-width='4'/>
  <text x='450' y='560' text-anchor='middle' fill='#fff' font-size='34' font-weight='800' font-family='system-ui' opacity='.9'>OFFLINE</text>
</svg>`;

const languageSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600' viewBox='0 0 900 600'>
  <rect width='900' height='600' fill='#0f172a'/>
  <circle cx='450' cy='290' r='150' fill='none' stroke='#334155' stroke-width='12'/>
  <circle cx='450' cy='290' r='150' fill='#1e293b' stroke='#334155' stroke-width='4' stroke-dasharray='8 6'/>
  <path d='M 260 380 Q 360 430 470 400 Q 560 370 620 430 Q 470 470 340 450 Q 240 435 260 380 Z' fill='#334155'/>
  <path d='M 200 290 Q 300 260 400 280 Q 500 300 560 380 Q 420 310 320 300 Q 250 292 200 290 Z' fill='#475569'/>
  <circle cx='420' cy='300' r='22' fill='#059669'/>
  <text x='450' y='560' text-anchor='middle' fill='#fff' font-size='34' font-weight='800' font-family='system-ui' opacity='.9'>LANGUAGES</text>
</svg>`;

const translationsSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='600' viewBox='0 0 900 600'>
  <rect width='900' height='600' fill='#0f172a'/>
  <rect x='160' y='90' width='580' height='420' rx='28' fill='#1e293b' stroke='#334155' stroke-width='10'/>
  <rect x='220' y='150' width='460' height='300' rx='18' fill='#334155' stroke='#475569' stroke-width='6'/>
  <text x='450' y='250' text-anchor='middle' fill='#f59e0b' font-size='44' font-weight='800' font-family='system-ui'>✎</text>
  <text x='450' y='380' text-anchor='middle' fill='#94a3b8' font-size='30' font-weight='700' font-family='system-ui'>Add · edit · share translations</text>
  <text x='450' y='560' text-anchor='middle' fill='#fff' font-size='34' font-weight='800' font-family='system-ui' opacity='.9'>TRANSLATIONS</text>
</svg>`;

const files = {
  'safety.svg': safetySvg,
  'plan.svg': planSvg,
  'offline.svg': offlineSvg,
  'language.svg': languageSvg,
  'translations.svg': translationsSvg,
};

for (const [name, content] of Object.entries(files)) {
  writeFileSync(`${dir}/${name}`, content);
  console.log(`wrote ${dir}/${name} (${Buffer.byteLength(content, 'utf8')} bytes)`);
}
