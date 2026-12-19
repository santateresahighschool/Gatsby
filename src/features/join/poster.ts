// What a printed or projected join QR says under the code: the link a person could type, with no scheme or trailing slash.
export function shortLink(url: string): string {
  return url.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}
