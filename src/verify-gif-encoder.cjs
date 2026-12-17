// Run with Node.js. No dependencies or browser required.
// Verifies the offline GIF89a encoder: header, dimensions, global color table,
// frame structure, LZW sub-blocks, trailer, and fixed-palette quantization.
const assert = require('node:assert/strict');
const { GifEncoder, quantizeIndex } = require('./gif-encoder.js');

const W = 352, H = 88;

function solidImage(r, g, b) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width: W, height: H };
}

// 1. Quantization maps a channel to one of six fixed levels.
assert.equal(quantizeIndex(255, 0, 0), 5 * 36 + 0 + 0, 'pure red maps to level 5,0,0');
assert.equal(quantizeIndex(0, 0, 255), 0 * 36 + 0 * 6 + 5, 'pure blue maps to level 0,0,5');
assert.equal(quantizeIndex(128, 128, 128), 3 * 36 + 3 * 6 + 3, 'mid gray maps to level 3,3,3');

const enc = new GifEncoder({ width: W, height: H, delay: 10 });
enc.addFrame(solidImage(255, 0, 0));
enc.addFrame(solidImage(0, 0, 255));

// Internal indexed frames match the fixed palette levels.
assert.equal(enc.frames[0][0], 180, 'red frame pixel index');
assert.equal(enc.frames[1][0], 5, 'blue frame pixel index');

const gif = enc.finish();
assert.ok(gif instanceof Uint8Array, 'finish returns Uint8Array');

let off = 0;
const u16 = () => gif[off] | (gif[off + 1] << 8);

// Header: GIF89a
assert.deepEqual(Array.from(gif.slice(0, 6)), [0x47, 0x49, 0x46, 0x38, 0x39, 0x61], 'GIF89a header');
off = 6;

// Logical Screen Descriptor
assert.equal(u16(), W, 'logical width'); off += 2;
assert.equal(u16(), H, 'logical height'); off += 2;
assert.equal(gif[off], 0xF7, 'GCT present, 256-entry table'); off += 1;
off += 2; // background index + aspect ratio

// Global Color Table: 256 entries x 3 bytes
assert.equal(gif.slice(off, off + 768).length, 768, 'global color table 768 bytes');
off += 768;

// Netscape looping extension present
assert.equal(gif[off], 0x21, 'extension introducer');
assert.equal(gif[off + 1], 0xFF, 'application extension label');
off += 14; // label + 11-char id + sub-block header
assert.equal(gif[off], 0x03, 'loop sub-block size');
off += 5; // sub-block size, loop flag, two count bytes, block terminator

// Two frames: GCE + image descriptor + LZW min code size + sub-blocks
for (let f = 0; f < 2; f++) {
  assert.equal(gif[off], 0x21, `frame ${f} GCE introducer`);
  assert.equal(gif[off + 1], 0xF9, `frame ${f} GCE label`);
  off += 8; // GCE block
  assert.equal(gif[off], 0x2C, `frame ${f} image separator`);
  off += 10; // descriptor separator + left/top/width/height + packed flag
  assert.equal(gif[off], 8, `frame ${f} LZW min code size`);
  off += 1;
  // walk data sub-blocks until 0 terminator
  while (gif[off] !== 0) {
    const size = gif[off];
    assert.ok(size > 0 && size <= 255, `frame ${f} sub-block size in range`);
    off += 1 + size;
  }
  off += 1; // terminator
}

// Trailer
assert.equal(gif[off], 0x3B, 'trailer byte');
off += 1;
assert.equal(off, gif.length, 'no trailing bytes after trailer');

// Two distinct solid frames compress to a small, non-empty output.
assert.ok(gif.length > 768 + 64, 'GIF body carries encoded frame data');
console.log('verify-gif-encoder OK:', gif.length, 'bytes,', enc.frames.length, 'frames');
