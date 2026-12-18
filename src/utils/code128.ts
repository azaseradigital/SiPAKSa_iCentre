// Fungsi untuk meng-encode string ke format Code 128B yang dapat dirender oleh font Code128.ttf
export function encodeCode128(text: string): string {
  const startCharB = 'É'; // Start Code B
  const stopChar = 'Ì';   // Stop Code

  let sum = 104; // Nilai dari Start Code B
  let body = '';

  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    let value: number;

    // Code 128B mencakup karakter ASCII 32-127
    if (charCode >= 32 && charCode <= 127) {
      value = charCode - 32;
      body += String.fromCharCode(charCode);
    } else {
      // Karakter tidak didukung di Code 128B, ganti dengan spasi
      value = 0; // Spasi
      body += ' ';
    }
    sum += value * (i + 1);
  }

  const checksumValue = sum % 103;
  const checksumChar = String.fromCharCode(checksumValue + 32);

  return `${startCharB}${body}${checksumChar}${stopChar}`;
}