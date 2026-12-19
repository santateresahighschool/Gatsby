// Why a file cannot be read as a list, in plain words, or null when it can. Looks only at the text the browser read.

// A CSV saved by older Excel or a district SIS is often Windows-1252, so "José" would decode as "Jos�" and look binary.
// UTF-8 first; when that leaves replacement marks and no NUL, the bytes are read as Windows-1252 instead.
export function decode(bytes: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("\uFFFD") || utf8.includes("\u0000")) return utf8;
  return new TextDecoder("windows-1252").decode(bytes);
}

export function unreadable(text: string): string | null {
  if (!text.trim()) return "That file is empty. Choose another, or paste the cells here.";
  if (text.startsWith("PK")) return "That is an Excel file. In Excel choose File > Save As > CSV, or copy the cells and paste them here.";
  if (text.startsWith("%PDF")) return "That is a PDF. Copy the names and emails out of it and paste them here.";
  if (/[\u0000�]/.test(text.slice(0, 4000))) return "That file is not a text list. Save it as CSV, or copy the cells and paste them here.";
  if (/^\s*[[{]\s*["{[]/.test(text)) return "That looks like a JSON file. Save the list as CSV, or copy the cells and paste them here.";
  return null;
}
