// Run with Node.js. No dependencies or browser required.
const assert = require('node:assert/strict');
const ApngEncoder = require('./apng-encoder.js');

const W = 4, H = 4;
function frame(seed) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < data.length; i++) data[i] = (seed + i) % 256;
  return { width: W, height: H, data };
}

const enc = new ApngEncoder({ width: W, height: H, delayMs: 80 });
enc.addFrame(frame(10));
enc.addFrame(frame(20));
const bytes = enc.finish();

// PNG signature
assert.deepEqual(Array.from(bytes.slice(0, 8)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Parse chunks
const chunks = [];
let o = 8;
while (o < bytes.length) {
  const len = (bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3];
  const type = String.fromCharCode(bytes[o + 4], bytes[o + 5], bytes[o + 6], bytes[o + 7]);
  const data = bytes.slice(o + 8, o + 8 + len);
  const crc = (bytes[o + 8 + len] << 24) | (bytes[o + 8 + len + 1] << 16) | (bytes[o + 8 + len + 2] << 8) | bytes[o + 8 + len + 3];
  chunks.push({ type, data, crc, body: bytes.slice(o + 4, o + 8 + len) });
  o += 12 + len;
}

const types = chunks.map(c => c.type);
assert.deepEqual(types[0], 'IHDR');
assert.ok(types.includes('acTL'));
assert.equal(types.filter(t => t === 'fcTL').length, 2);
assert.ok(types.includes('IDAT'));
assert.equal(types.filter(t => t === 'fdAT').length, 1);
assert.equal(types[types.length - 1], 'IEND');

// IHDR dimensions + color type 6 (RGBA)
const ihdr = chunks.find(c => c.type === 'IHDR').data;
const ihdrW = (ihdr[0] << 24) | (ihdr[1] << 16) | (ihdr[2] << 8) | ihdr[3];
const ihdrH = (ihdr[4] << 24) | (ihdr[5] << 16) | (ihdr[6] << 8) | ihdr[7];
assert.equal(ihdrW, W);
assert.equal(ihdrH, H);
assert.equal(ihdr[8], 8, 'bit depth 8');
assert.equal(ihdr[9], 6, 'color type RGBA');

// acTL: 2 frames, plays forever
const actl = chunks.find(c => c.type === 'acTL').data;
const nframes = (actl[0] << 24) | (actl[1] << 16) | (actl[2] << 8) | actl[3];
const nplays = (actl[4] << 24) | (actl[5] << 16) | (actl[6] << 8) | actl[7];
assert.equal(nframes, 2);
assert.equal(nplays, 0);

// fcTL delay: 80ms / 100 -> num 8, den 100
const fctl = chunks.find(c => c.type === 'fcTL').data;
const delayNum = (fctl[20] << 8) | fctl[21];
const delayDen = (fctl[22] << 8) | fctl[23];
assert.equal(delayNum, 8);
assert.equal(delayDen, 100);

// CRC32 recompute matches every chunk
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
for (const c of chunks) {
  assert.equal(crc32(c.body), c.crc >>> 0, 'CRC matches for ' + c.type);
}

// zlib stored stream sanity: first byte 0x78, second 0x01; last 4 bytes Adler32
const idat = chunks.find(c => c.type === 'IDAT').data;
assert.equal(idat[0], 0x78);
assert.equal(idat[1], 0x01);
const ad = (idat[idat.length - 4] << 24) | (idat[idat.length - 3] << 16) | (idat[idat.length - 2] << 8) | idat[idat.length - 1];
assert.ok(ad > 0);

// Single frame encoder still valid (IDAT only, no fdAT)
const one = new ApngEncoder({ width: W, height: H });
one.addFrame(frame(1));
const oneBytes = one.finish();
const oneTypes = [];
let p = 8;
while (p < oneBytes.length) {
  const len = (oneBytes[p] << 24) | (oneBytes[p + 1] << 16) | (oneBytes[p + 2] << 8) | oneBytes[p + 3];
  oneTypes.push(String.fromCharCode(oneBytes[p + 4], oneBytes[p + 5], oneBytes[p + 6], oneBytes[p + 7]));
  p += 12 + len;
}
assert.ok(oneTypes.includes('IDAT'));
assert.equal(oneTypes.filter(t => t === 'fdAT').length, 0);

console.log('APNG encoder passed: signature, acTL/fcTL/IDAT/fdAT, CRC32, zlib stored, delays.');
