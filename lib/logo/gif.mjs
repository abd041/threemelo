// GIF89a encoder with a fixed 3/3/2-bit palette. Clear codes bound the LZW
// dictionary, keeping encoding deterministic and memory use predictable.
export function encodeGIF(frames, width, height, delay = 10, loop = true) {
  if (!frames.length || frames.length > 72 || width * height > 384 * 384) throw Error('GIF is limited to 384 × 384 and 72 frames.');
  const bytes = [], put = (...v) => { for (const b of v) bytes.push(b); }, word = n => put(n & 255, n >> 8), text = s => { for (const c of s) put(c.charCodeAt(0)); };
  text('GIF89a'); word(width); word(height); put(0xf7, 0, 0);
  for (let i = 0; i < 256; i++) put(Math.round((i >> 5) * 255 / 7), Math.round(((i >> 2) & 7) * 255 / 7), (i & 3) * 85);
  if (loop) { put(0x21, 0xff, 11); text('NETSCAPE2.0'); put(3, 1, 0, 0, 0); }
  for (const rgba of frames) {
    if (rgba.length !== width * height * 4) throw Error('Invalid GIF frame.');
    put(0x21, 0xf9, 4, 0); word(delay); put(0, 0, 0x2c); word(0); word(0); word(width); word(height); put(0, 8);
    const data = []; let bits = 0, value = 0, count = 0;
    const code = n => { value |= n << bits; bits += 9; while (bits >= 8) { data.push(value & 255); value >>= 8; bits -= 8; } };
    code(256);
    for (let p = 0; p < rgba.length; p += 4) {
      if (count === 200) { code(256); count = 0; }
      code((rgba[p] >> 5) << 5 | (rgba[p + 1] >> 5) << 2 | (rgba[p + 2] >> 6)); count++;
    }
    code(257); if (bits) data.push(value & 255);
    for (let p = 0; p < data.length; p += 255) { const n = Math.min(255, data.length - p); put(n); for (let j = 0; j < n; j++) put(data[p + j]); } put(0);
  }
  put(0x3b); return new Blob([new Uint8Array(bytes)], {type: 'image/gif'});
}
