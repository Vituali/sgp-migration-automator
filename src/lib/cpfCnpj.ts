const LOOSE_DOC =
  /(\d{2}[./\s-]?\d{3}[./\s-]?\d{3}[./\s-]?\d{4}[./\s-]?\d{2})|(\d{3}[./\s-]?\d{3}[./\s-]?\d{3}[./\s-]?\d{2})/;

export function extractDocument(text: string): string | null {
  const match = text.match(LOOSE_DOC);
  if (match) return match[0].replace(/\D/g, "");
  return null;
}

export function cleanDocument(doc: string): string {
  return doc.replace(/\D/g, "");
}

export function isValidCpf(doc: string): boolean {
  const digits = cleanDocument(doc);
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(digits[i]) * (10 - i);
  let rem = (sum * 10) % 11;
  if (rem === 10) rem = 0;
  if (rem !== parseInt(digits[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(digits[i]) * (11 - i);
  rem = (sum * 10) % 11;
  if (rem === 10) rem = 0;
  return rem === parseInt(digits[10]);
}

export function isValidCnpj(doc: string): boolean {
  const digits = cleanDocument(doc);
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (pos: number) => {
    const multipliers = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < pos; i++)
      sum += parseInt(digits[i]) * multipliers[i + (13 - pos)];
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  return calc(12) === parseInt(digits[12]) && calc(13) === parseInt(digits[13]);
}
