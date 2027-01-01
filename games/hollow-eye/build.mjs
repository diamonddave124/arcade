import { build } from 'esbuild'; import fs from 'fs';
// The local Playwright tools use a separate file. A URL can never enable test hooks.
const test = process.argv.includes('--test');
const notice = (name, pkg) => name + '\n' + fs.readFileSync(`node_modules/${pkg}/LICENSE`, 'utf8').trim();
const licenses = [notice('Three.js', 'three'), notice('Cormorant Garamond', '@fontsource/cormorant-garamond')].join('\n\n');
const b64 = f => fs.readFileSync(f).toString('base64');
const tr = JSON.parse(fs.readFileSync('assets/trace.json'));
fs.writeFileSync('src/assets.gen.js', `export const IMG=${JSON.stringify(Object.fromEntries(['sky', 'eye', 'spiral', 'skin', 'paper'].map(n => [n, 'data:image/jpeg;base64,' + b64(`assets/${n}.jpg`)])))};\nexport const TRACE=${JSON.stringify(tr)};`);
// the sound workshop again, as text, so it can run in a background thread from this one file
const wk = await build({ stdin: { contents: "import{render}from'./synth.js';onmessage=e=>{for(const [n,v] of e.data){const b=render(n,v);postMessage([n,v,b],[b.buffer])}postMessage(0)}", resolveDir: 'src' }, bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], write: false });
fs.writeFileSync('src/worker.gen.js', `export const WORKER=${JSON.stringify(wk.outputFiles[0].text)};`);
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], define: { __TEST__: String(test) }, outfile: 'out.js', legalComments: 'eof' });
const F = w => `@font-face{font-family:"Cormorant Garamond";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-${w}-normal.woff2`)}) format("woff2")}`;
const js = fs.readFileSync('out.js', 'utf8').replace(/<\/script/gi, '<\\/script');
let h = fs.readFileSync('src/index.html', 'utf8');
h = h.replace('<title>', () => `\n<link rel="manifest" href="./manifest.webmanifest">\n<!--\n${licenses}\n-->\n<title>`).replace('/*FONTS*/', () => F(600) + F(700)).replace('/*CSS*/', () => fs.readFileSync('src/style.css', 'utf8')).replace('/*JS*/', () => js);
fs.writeFileSync(test ? 'the-hollow-eye.html' : 'index.html', h); console.log((h.length / 1024).toFixed(0) + ' KB');
