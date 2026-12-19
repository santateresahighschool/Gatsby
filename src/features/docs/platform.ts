import type { Platform } from "./types";

// The device a visitor is on, from the user agent and touch points (an iPad asks for the desktop site and calls itself a Mac).
// Null on a computer, where the page keeps its first tab.
export function detect(ua: string, touch: number): Platform | null {
  if (/Android/.test(ua)) return "android";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return /CriOS/.test(ua) ? "iphone-chrome" : "iphone-safari";
  return null;
}
