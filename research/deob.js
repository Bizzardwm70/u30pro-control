const fs = require('fs');

let src = fs.readFileSync(process.argv[2] || 'script_requests.js', 'utf8');

// Extract the array function body
function extractArray(src) {
  const m = src.match(/function _0x408f\(\)\{const _0x24f775=(\[[\s\S]*?\]);/);
  if (!m) throw new Error('array not found');
  return eval(m[1]);
}

// Replicate the rotation IIFE to find correct rotation
function rotate(arr, target) {
  const parseIntLocal = (x) => parseInt(x, 10);
  // The IIFE references _0x2f65c3 (decoder). Build decoder over original array.
  function decoder(idx) { return arr[idx - 0x159]; }
  let arrCopy = arr.slice();
  const orig = arr.slice();
  function dec(idx) { return arrCopy[idx - 0x159]; }
  while (true) {
    try {
      const val = -parseInt(dec(0x21d))/0x1 + parseInt(dec(0x310))/0x2 + -parseInt(dec(0x3f6))/0x3
        + parseInt(dec(0x409))/0x4*(parseInt(dec(0x1ee))/0x5) + -parseInt(dec(0x3aa))/0x6
        + -parseInt(dec(0x17b))/0x7 + -parseInt(dec(0x2d9))/0x8*(-parseInt(dec(0x419))/0x9);
      if (val === target) break;
      arrCopy.push(arrCopy.shift());
    } catch (e) {
      arrCopy.push(arrCopy.shift());
    }
  }
  return arrCopy;
}

const arr0 = extractArray(src);
const arr = rotate(arr0, 0xc6b84);
function decode(idx) { return arr[idx - 0x159]; }

console.error('Array length:', arr.length);
console.error('Sample decodes:', decode(0x21d), decode(0x383), decode(0x316));

// Collect all aliases of the decoder: variables assigned from _0x5b6dea or _0x2724
const aliases = new Set(['_0x2724', '_0x5b6dea']);
let prev;
do {
  prev = aliases.size;
  const re = /(?:const|let|var)?\s*([_$a-zA-Z][\w$]*)\s*=\s*(_0x[0-9a-f]+|[_$a-zA-Z][\w$]*)/g;
  let m;
  while ((m = re.exec(src))) {
    if (aliases.has(m[2]) && /^_0x[0-9a-f]+$/.test(m[1])) aliases.add(m[1]);
  }
} while (aliases.size !== prev);
console.error('Decoder aliases:', [...aliases].slice(0, 30).join(' '), 'count=', aliases.length);

// Replace all alias(0xNNN) calls with JSON string literal
const aliasRegex = new RegExp('\\b(' + [...aliases].join('|') + ')\\((0x[0-9a-f]+)\\)', 'g');
src = src.replace(aliasRegex, (full, alias, hex) => {
  const idx = parseInt(hex, 16);
  const val = decode(idx);
  if (val === undefined) return full;
  return JSON.stringify(val);
});

fs.writeFileSync(process.argv[3] || 'requests.deob.js', src);
console.error('Wrote', process.argv[3] || 'requests.deob.js');
