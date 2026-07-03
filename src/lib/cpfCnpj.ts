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
