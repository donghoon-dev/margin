// Generates crisp PWA PNG icons (180, 192, 512) using pure Node zlib (zero external deps).
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function renderMarginIcon(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const s = (v) => v / 512;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (1 + size * 4);
    raw[rowOff] = 0; // filter None
    const ny = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      // Background cream #faf7f2
      let r = 0xfa, g = 0xf7, b = 0xf2;

      // Page card (76..436)
      if (nx >= s(76) && nx <= s(436) && ny >= s(76) && ny <= s(436)) {
        const border =
          nx < s(88) || nx > s(424) || ny < s(88) || ny > s(424);
        if (border) {
          r = 0xe4; g = 0xdd; b = 0xd0;
        } else {
          r = 0xff; g = 0xff; b = 0xff;
        }
      }

      // Terracotta vertical margin rule at x=176 (#ad4822)
      if (Math.abs(nx - s(176)) <= s(8) && ny >= s(96) && ny <= s(416)) {
        r = 0xad; g = 0x48; b = 0x22;
      }

      // Margin note dot at (128, 232)
      const dx = nx - s(128);
      const dy = ny - s(232);
      if (dx * dx + dy * dy <= s(17) * s(17)) {
        r = 0xad; g = 0x48; b = 0x22;
      }

      // Text lines (#2a2521)
      const inLine1 = ny >= s(159) && ny <= s(177) && nx >= s(214) && nx <= s(378);
      const inLine2 = ny >= s(223) && ny <= s(241) && nx >= s(214) && nx <= s(378);
      const inLine3 = ny >= s(287) && ny <= s(305) && nx >= s(214) && nx <= s(344);
      if (inLine1 || inLine2 || inLine3) {
        r = 0x2a; g = 0x25; b = 0x21;
      }

      const px = rowOff + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 0xff;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

await mkdir("public/icons", { recursive: true });
await writeFile("public/icons/icon-192.png", renderMarginIcon(192));
await writeFile("public/icons/icon-512.png", renderMarginIcon(512));
await writeFile("public/icons/maskable-512.png", renderMarginIcon(512));
await writeFile("src/app/apple-icon.png", renderMarginIcon(180));
await copyFile("src/app/icon.svg", "public/icon.svg");
console.log("Generated PWA icons");
