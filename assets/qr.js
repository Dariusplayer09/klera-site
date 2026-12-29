/* A small QR code maker for klera.tech links: bytes, error level M, versions 1 to 5 (up to 84 characters).
   kleraQR(text) returns an <svg> string with its quiet zone. Written from ISO/IEC 18004; no library. */
(() => {
  "use strict";
  // Version: data bytes in all, error bytes per block, blocks.
  const SIZES = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2]];

  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

  function errorBytes(data, count) {
    let poly = [1];
    for (let i = 0; i < count; i++) {
      const next = [...poly, 0];
      poly.forEach((c, j) => { next[j + 1] ^= times(c, EXP[i]); });
      poly = next;
    }
    const rest = [...data, ...Array(count).fill(0)];
    for (let i = 0; i < data.length; i++) {
      const lead = rest[i];
      poly.forEach((c, j) => { rest[i + j] ^= times(c, lead); });
    }
    return rest.slice(data.length);
  }

  function codewords(bytes, [room, ecc, blocks]) {
    let bits = "0100" + bytes.length.toString(2).padStart(8, "0") + bytes.map((b) => b.toString(2).padStart(8, "0")).join("");
    bits += "0".repeat(Math.min(4, room * 8 - bits.length));
    bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
    const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
    for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);
    const each = room / blocks;
    const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * each, (i + 1) * each));
    const checks = parts.map((p) => errorBytes(p, ecc));
    const woven = (list) => list[0].flatMap((_, i) => list.map((p) => p[i]));
    return [...woven(parts), ...woven(checks)];
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  function draw(words, version, mask) {
    const n = 17 + version * 4;
    const grid = Array.from({ length: n }, () => Array(n).fill(null));
    const set = (r, c, on) => { if (r >= 0 && c >= 0 && r < n && c < n) grid[r][c] = on ? 1 : 0; };
    const square = (r, c, reach, dark) => {
      for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) set(r + y, c + x, dark(Math.max(Math.abs(x), Math.abs(y))));
    };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [3, n - 4], [n - 4, 3]].forEach(([r, c]) => square(r, c, 4, (d) => d !== 2 && d !== 4));
    if (version > 1) square(n - 7, n - 7, 2, (d) => d !== 1);

    // Format: level M is 00, then the mask, then its own error code.
    let rest = mask << 10;
    for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
    const format = ((mask << 10) | rest) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const on = (format >> i) & 1;
      if (i < 6) set(i, 8, on); else if (i < 8) set(i + 1, 8, on); else set(n - 15 + i, 8, on);
      if (i < 8) set(8, n - 1 - i, on); else if (i === 8) set(8, 7, on); else set(8, 14 - i, on);
    }
    set(n - 8, 8, 1);

    let at = 0;
    for (let right = n - 1; right > 0; right -= 2) {
      if (right === 6) right = 5;   // the timing column is skipped whole
      const up = ((right + 1) & 2) === 0;
      for (let i = 0; i < n; i++) {
        const r = up ? n - 1 - i : i;
        for (const c of [right, right - 1]) {
          if (grid[r][c] !== null) continue;
          const bit = at < words.length * 8 ? (words[at >> 3] >> (7 - (at & 7))) & 1 : 0;
          at++;
          grid[r][c] = bit ^ (MASKS[mask](r, c) ? 1 : 0);
        }
      }
    }
    return grid;
  }

  // The standard's penalty: long runs, 2 by 2 squares, shapes like a finder, too dark or too light.
  function penalty(grid) {
    const n = grid.length;
    let score = 0, dark = 0;
    for (const rows of [grid, grid.map((_, c) => grid.map((row) => row[c]))]) {
      for (const row of rows) {
        const line = row.join("");
        for (const run of line.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
        for (let i = 0; i <= n - 11; i++) { const s = line.slice(i, i + 11); if (s === "10111010000" || s === "00001011101") score += 40; }
      }
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      dark += grid[r][c];
      if (r && c && grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r - 1][c - 1]) score += 3;
    }
    return score + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
  }

  window.kleraQR = (text) => {
    const bytes = [...new TextEncoder().encode(text)];
    const index = SIZES.findIndex(([room]) => bytes.length + 2 <= room);
    if (index < 0) return "";
    const words = codewords(bytes, SIZES[index]);
    const grid = MASKS.map((_, m) => draw(words, index + 1, m)).reduce((a, b) => (penalty(b) < penalty(a) ? b : a));
    const n = grid.length + 8;   // four empty squares on every side
    const path = grid.flatMap((row, r) => row.map((on, c) => (on ? `M${c + 4} ${r + 4}h1v1h-1z` : ""))).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#171307" d="${path}"/></svg>`;
  };
})();
