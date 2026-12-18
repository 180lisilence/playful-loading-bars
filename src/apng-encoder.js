/*
 * Offline APNG encoder (UMD, zero dependencies, browser + Node).
 *
 * Generates an animated PNG without relying on a browser-native PNG/deflate
 * encoder. Pixel data is wrapped in zlib *stored* (uncompressed) blocks, so
 * only CRC32 and Adler32 checksums are required. Frames are RGBA 8-bit.
 *
 * Usage:
 *   const enc = new ApngEncoder({ width: P.W, height: P.H, delayMs: 80 });
 *   enc.addFrame(canvas);            // canvas  with getImageData
 *   enc.addFrame({ width, height, data }); // ImageData-like
 *   const bytes = enc.finish();      // Uint8Array
 *
 * Not part of the Android APK; used by the web workshop export only.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ApngEncoder = factory();
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  // CRC32 (IEEE 802.3, poly 0xEDB88320)
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function adler32(bytes) {
    let a = 1, b = 0;
    for (let i = 0; i < bytes.length; i++) {
      a = (a + bytes[i]) % 65521;
      b = (b + a) % 65521;
    }
    return ((b << 16) | a) >>> 0;
  }

  function zlibStored(data) {
    const out = [];
    out.push(0x78, 0x01); // CMF, FLG (no preset dict, check bits)
    const MAX = 65535;
    let off = 0;
    while (off < data.length) {
      const chunk = Math.min(MAX, data.length - off);
      const final = off + chunk >= data.length ? 1 : 0;
      out.push(final << 0); // BFINAL=1, BTYPE=00 (stored)
      // pad to byte boundary after the 3-bit header
      out.push(0x00);
      const len = chunk, nlen = (~chunk) & 0xffff;
      out.push(len & 0xff, (len >> 8) & 0xff);
      out.push(nlen & 0xff, (nlen >> 8) & 0xff);
      for (let i = 0; i < chunk; i++) out.push(data[off + i]);
      off += chunk;
    }
    if (data.length === 0) out.push(0x01, 0x00, 0x00, 0x00, 0x00); // empty stored block
    const ad = adler32(data);
    out.push((ad >> 24) & 0xff, (ad >> 16) & 0xff, (ad >> 8) & 0xff, ad & 0xff);
    return new Uint8Array(out);
  }

  function chunk(type, data) {
    const len = data.length;
    const body = new Uint8Array(4 + type.length + len + 4);
    let o = 0;
    body[o++] = (len >> 24) & 0xff; body[o++] = (len >> 16) & 0xff;
    body[o++] = (len >> 8) & 0xff; body[o++] = len & 0xff;
    for (let i = 0; i < type.length; i++) body[o++] = type.charCodeAt(i);
    for (let i = 0; i < len; i++) body[o++] = data[i];
    const crc = crc32(body.subarray(4, o));
    body[o++] = (crc >> 24) & 0xff; body[o++] = (crc >> 16) & 0xff;
    body[o++] = (crc >> 8) & 0xff; body[o++] = crc & 0xff;
    return body;
  }

  function u32(v) { return [(v >> 24) & 0xff, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff]; }
  function u16(v) { return [(v >> 8) & 0xff, v & 0xff]; }

  function ApngEncoder(opts) {
    this.width = opts.width;
    this.height = opts.height;
    this.delayNum = opts.delayNum != null ? opts.delayNum : Math.max(1, Math.round((opts.delayMs || 80) / 10));
    this.delayDen = opts.delayDen != null ? opts.delayDen : 100;
    this.frames = [];
  }

  ApngEncoder.prototype.addFrame = function (source) {
    let w, h, data;
    if (source && source.data && source.width && source.height) {
      w = source.width; h = source.height; data = source.data;
    } else if (source && typeof source.getContext === 'function') {
      const img = source.getContext('2d').getImageData(0, 0, source.width, source.height);
      w = img.width; h = img.height; data = img.data;
    } else {
      throw new Error('ApngEncoder.addFrame: source must be a canvas or ImageData-like');
    }
    if (w !== this.width || h !== this.height) throw new Error('ApngEncoder: frame size mismatch');
    this.frames.push(new Uint8Array(data));
  };

  // Pack one RGBA frame into a filtered scanline byte buffer.
  ApngEncoder.prototype._scanlines = function (rgba) {
    const stride = this.width * 4;
    const out = new Uint8Array(this.height * (stride + 1));
    let o = 0;
    for (let y = 0; y < this.height; y++) {
      out[o++] = 0; // filter: none
      for (let x = 0; x < stride; x++) out[o++] = rgba[y * stride + x];
    }
    return out;
  };

  ApngEncoder.prototype._fcTL = function (seq) {
    const d = [];
    d.push(...u32(seq));
    d.push(...u32(this.width)); d.push(...u32(this.height));
    d.push(...u32(0)); d.push(...u32(0));
    d.push(...u16(this.delayNum)); d.push(...u16(this.delayDen));
    d.push(0); // dispose: APNG_DISPOSE_OP_NONE
    d.push(0); // blend: APNG_BLEND_OP_SOURCE
    return chunk('fcTL', new Uint8Array(d));
  };

  ApngEncoder.prototype.finish = function () {
    if (this.frames.length === 0) throw new Error('ApngEncoder: no frames');
    const parts = [];
    parts.push(new Uint8Array(PNG_SIGNATURE));

    // IHDR: 8-bit, color type 6 (RGBA), compression/filter/interlace 0
    const ihdr = [];
    ihdr.push(...u32(this.width), ...u32(this.height));
    ihdr.push(8, 6, 0, 0, 0);
    parts.push(chunk('IHDR', new Uint8Array(ihdr)));

    // acTL: frame count, plays forever (0)
    parts.push(chunk('acTL', new Uint8Array([...u32(this.frames.length), ...u32(0)])));

    this.frames.forEach((rgba, i) => {
      const scan = this._scanlines(rgba);
      const z = zlibStored(scan);
      parts.push(this._fcTL(i));
      if (i === 0) {
        parts.push(chunk('IDAT', z));
      } else {
        // fdAT: 4-byte sequence number precedes the zlib stream
        const fd = [];
        fd.push(...u32(i));
        for (let k = 0; k < z.length; k++) fd.push(z[k]);
        parts.push(chunk('fdAT', new Uint8Array(fd)));
      }
    });

    parts.push(chunk('IEND', new Uint8Array(0)));

    let total = 0;
    for (const p of parts) total += p.length;
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };

  return ApngEncoder;
});
