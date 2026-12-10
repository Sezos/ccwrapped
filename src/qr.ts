import QRCode from 'qrcode';

const QUIET = 2;
const ON = '\x1b[47;30m'; // white background, black foreground: scans on light and dark terminals
const OFF = '\x1b[0m';

/** Terminal QR (error correction L) drawn with half-blocks, two modules per text row. */
export function renderQr(text: string): string {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'L' }).modules;
  const total = size + QUIET * 2;
  const dark = (x: number, y: number): boolean => {
    const mx = x - QUIET;
    const my = y - QUIET;
    return mx >= 0 && my >= 0 && mx < size && my < size && data[my * size + mx] === 1;
  };
  const lines: string[] = [];
  for (let y = 0; y < total; y += 2) {
    let row = '';
    for (let x = 0; x < total; x++) {
      const top = dark(x, y);
      const bottom = dark(x, y + 1);
      row += top ? (bottom ? '█' : '▀') : bottom ? '▄' : ' ';
    }
    lines.push(`${ON}${row}${OFF}`);
  }
  return lines.join('\n');
}
