const FALLBACK = '#a4d4c5';

function channel(value: number) {
  const ratio = value / 255;
  return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = channel((value >> 16) & 255);
  const green = channel((value >> 8) & 255);
  const blue = channel(value & 255);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function readableInk(background: string) {
  return luminance(background) > 0.179 ? '#0a0a0a' : '#ffffff';
}

export function serviceColor(color: string | null | undefined) {
  return color && /^#[\da-f]{6}$/i.test(color) ? color : FALLBACK;
}
