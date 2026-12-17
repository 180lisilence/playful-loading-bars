/* Offline GIF89a encoder. No dependencies, no network, no third-party SDK.
   Fixed 6x6x6 (216) palette padded to 256; GIF LZW with variable code size.
   UMD: usable from Node (module.exports) and inlined into the browser workshop page. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GifEncoder = api.GifEncoder;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var PALETTE_SIZE = 256;
  var MIN_CODE_SIZE = 8;
  var MAX_CODE = 4096;

  function buildPalette() {
    var pal = [];
    for (var r = 0; r < 6; r++)
      for (var g = 0; g < 6; g++)
        for (var b = 0; b < 6; b++)
          pal.push([Math.round(r * 255 / 5), Math.round(g * 255 / 5), Math.round(b * 255 / 5)]);
    while (pal.length < PALETTE_SIZE) pal.push([0, 0, 0]);
    return pal;
  }

  function channelIndex(v) {
    return Math.max(0, Math.min(5, Math.round(v / 255 * 5)));
  }

  function quantizeIndex(r, g, b) {
    return channelIndex(r) * 36 + channelIndex(g) * 6 + channelIndex(b);
  }

  // GIF-variant LZW: clear code = 2^minCodeSize, EOF = clear+1, codes start at clear+2.
  function lzwEncode(indexed, minCodeSize) {
    var clearCode = 1 << minCodeSize;
    var eofCode = clearCode + 1;
    var codeSize = minCodeSize + 1;
    var nextCode = eofCode + 1;
    var dict = Object.create(null);
    var out = [];
    var bitBuf = 0, bitLen = 0;

    function writeCode(code) {
      bitBuf |= code << bitLen;
      bitLen += codeSize;
      while (bitLen >= 8) {
        out.push(bitBuf & 0xff);
        bitBuf >>= 8;
        bitLen -= 8;
      }
    }

    writeCode(clearCode);
    var prev = indexed[0];
    var i, key, entry;
    for (i = 1; i < indexed.length; i++) {
      key = prev + ',' + indexed[i];
      entry = dict[key];
      if (entry !== undefined) {
        prev = entry;
      } else {
        writeCode(prev);
        if (nextCode < MAX_CODE) {
          dict[key] = nextCode;
          nextCode++;
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        }
        prev = indexed[i];
      }
    }
    writeCode(prev);
    writeCode(eofCode);
    if (bitLen > 0) out.push(bitBuf & 0xff);
    return out;
  }

  function packBlocks(bytes) {
    var out = [];
    for (var i = 0; i < bytes.length; i += 255) {
      var chunk = bytes.slice(i, i + 255);
      out.push(chunk.length);
      for (var j = 0; j < chunk.length; j++) out.push(chunk[j]);
    }
    out.push(0);
    return out;
  }

  function GifEncoder(opts) {
    opts = opts || {};
    this.width = opts.width || 352;
    this.height = opts.height || 88;
    this.delay = opts.delay != null ? opts.delay : 10; // centiseconds between frames
    this.palette = buildPalette();
    this.frames = [];
  }

  GifEncoder.prototype.addFrame = function (source) {
    var img = source && source.data ? source : source.getContext('2d').getImageData(0, 0, this.width, this.height);
    var data = img.data;
    var idx = new Uint8Array(this.width * this.height);
    for (var i = 0; i < idx.length; i++) {
      idx[i] = quantizeIndex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    }
    this.frames.push(idx);
  };

  GifEncoder.prototype.finish = function () {
    var w = this.width, h = this.height;
    var bytes = [];
    var push = function (b) { bytes.push(b); };

    var i, p, b, block;
    // Header: GIF89a
    push(0x47); push(0x49); push(0x46); push(0x38); push(0x39); push(0x61);
    // Logical Screen Descriptor
    push(w & 255); push(w >> 8); push(h & 255); push(h >> 8);
    push(0xF7); // global table present, 8-bit resolution, 256-entry GCT
    push(0);    // background color index
    push(0);    // aspect ratio
    // Global Color Table
    for (i = 0; i < this.palette.length; i++) {
      p = this.palette[i];
      push(p[0]); push(p[1]); push(p[2]);
    }
    // Netscape looping extension: loop forever
    push(0x21); push(0xFF); push(0x0B);
    push(0x4E); push(0x45); push(0x54); push(0x53); push(0x43); push(0x41);
    push(0x50); push(0x45); push(0x32); push(0x2E); push(0x30);
    push(0x03); push(0x01); push(0x00); push(0x00); push(0x00);

    for (var f = 0; f < this.frames.length; f++) {
      var idx = this.frames[f];
      // Graphic Control Extension
      push(0x21); push(0xF9); push(0x04); push(0x00);
      push(this.delay & 255); push(this.delay >> 8);
      push(0); push(0);
      // Image Descriptor: left/top 0, no local table
      push(0x2C); push(0); push(0); push(0); push(0);
      push(w & 255); push(w >> 8); push(h & 255); push(h >> 8); push(0);
      // LZW min code size followed by sub-blocks
      push(MIN_CODE_SIZE);
      var lzw = lzwEncode(Array.prototype.slice.call(idx), MIN_CODE_SIZE);
      block = packBlocks(lzw);
      for (b = 0; b < block.length; b++) push(block[b]);
    }
    // Trailer
    push(0x3B);
    return Uint8Array.from(bytes);
  };

  return { GifEncoder: GifEncoder, quantizeIndex: quantizeIndex };
});
