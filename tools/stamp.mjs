// Stamps every src module with the game's VERSION in the import map of index.html and beta/index.html, so phones never mix a new
// page with cached old code. Also lists every module for the browser to fetch at once (0.15.1: they used to load in a chain, file by file).
// run before each push: node tools/stamp.mjs
import fs from 'node:fs'; import path from 'node:path';
const R = path.resolve(import.meta.dirname, '..');
/* three.js and every loader file reached from the game's own imports */
const libs = new Set(), walk = f => { if (libs.has(f)) return; libs.add(f); const s = fs.readFileSync(R + '/' + f, 'utf8');
  for (const m of s.matchAll(/^(?:import|export)\b[^;'"]*?from\s*['"]([^'"]+)['"]|^\}\s*from\s*['"]([^'"]+)['"]/gm)) { const q = m[1] || m[2];
    walk(q === 'three' ? 'lib/three.module.min.js' : q.startsWith('three/addons/') ? 'lib/jsm/' + q.slice(13) : path.posix.join(path.posix.dirname(f), q)) } };
for (const [page, dir] of [['index.html', 'src/'], ['beta/index.html', 'beta/src/']]) {
  const v = fs.readFileSync(`${R}/${dir}game.js`, 'utf8').match(/VERSION = '([^']+)'/)[1];
  const map = { three: './lib/three.module.min.js', 'three/addons/': './lib/jsm/' }, src = fs.readdirSync(`${R}/${dir}`).filter(f => f.endsWith('.js'));
  for (const f of src) map[`./${dir}${f}`] = `./${dir}${f}?v=${v}`;
  libs.clear(); for (const f of src) for (const m of fs.readFileSync(`${R}/${dir}${f}`, 'utf8').matchAll(/from\s*['"](three[^'"]*)['"]/g)) walk(m[1] === 'three' ? 'lib/three.module.min.js' : 'lib/jsm/' + m[1].slice(13));
  const pre = [...libs, ...src.map(f => `${dir}${f}?v=${v}`)].map(f => `<link rel="modulepreload" href="${f}">`).join('');
  let h = fs.readFileSync(`${R}/${page}`, 'utf8');
  h = h.replace(/<script type="importmap">.*?<\/script>(<link rel="modulepreload"[^>]*>)*/, '<script type="importmap">' + JSON.stringify({ imports: map }) + '</script>' + pre);
  h = h.replace(/(<script type="module" src="(?:beta\/)?src\/game\.js)[^"]*("><\/script>)/, `$1?v=${v}$2`).replace(/(jss-pad\.js\?v=)[\d.]+/, `$1${v}`);
  h = h.replace(/jss-lightgun\.js\?v=[^"]*/, 'jss-lightgun.js?v=' + v);
  fs.writeFileSync(`${R}/${page}`, h); console.log('stamped', page, v, libs.size, 'library files');
}
