function hexToHsl(hex) {
  let r = 0, g = 0, b = 0;
  if (hex.length == 4) {
    r = "0x" + hex[1] + hex[1];
    g = "0x" + hex[2] + hex[2];
    b = "0x" + hex[3] + hex[3];
  } else if (hex.length == 7) {
    r = "0x" + hex[1] + hex[2];
    g = "0x" + hex[3] + hex[4];
    b = "0x" + hex[5] + hex[6];
  }
  r /= 255; g /= 255; b /= 255;
  let cmin = Math.min(r,g,b),
      cmax = Math.max(r,g,b),
      delta = cmax - cmin,
      h = 0, s = 0, l = 0;
  if (delta == 0) h = 0;
  else if (cmax == r) h = ((g - b) / delta) % 6;
  else if (cmax == g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  l = (cmax + cmin) / 2;
  s = delta == 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  s = +(s * 100).toFixed(1);
  l = +(l * 100).toFixed(1);
  return `${h} ${s}% ${l}%`;
}
console.log("--bg-primary:", hexToHsl("#080F1F"));
console.log("--bg-secondary:", hexToHsl("#0D1526"));
console.log("--text-primary:", hexToHsl("#F4F7FB"));
console.log("--text-secondary:", hexToHsl("#9AA7BD"));
console.log("--text-muted:", hexToHsl("#6F7C92"));
console.log("--success:", hexToHsl("#34C98A"));
console.log("--expense:", hexToHsl("#FF5D6C"));
console.log("--purple:", hexToHsl("#A970FF"));
console.log("--blue:", hexToHsl("#5A9CFF"));
console.log("--orange:", hexToHsl("#FF9D45"));
// Surface colors from rgba
// rgba(22, 30, 48, 0.72) -> RGB 22 30 48
console.log("--surface-tertiary-base:", hexToHsl("#161E30"));
// rgba(24, 33, 54, 0.65) -> RGB 24 33 54
console.log("--surface-glass-base:", hexToHsl("#182136"));
// rgba(28, 38, 61, 0.82) -> RGB 28 38 61
console.log("--surface-strong-base:", hexToHsl("#1C263D"));
