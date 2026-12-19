// One drawn step on the Home Screen page, keyed to an illustration in home-screen-art.tsx.
export type Art = "safari-more" | "safari-menu" | "share-sheet" | "add-switch" | "home" | "chrome-share" | "android-menu" | "android-row" | "android-install";

// The device a set of steps is for. Sections that name one render as tabs, and the visitor's own device opens first.
export type Platform = "iphone-safari" | "iphone-chrome" | "android";

// One docs page. Paragraph and step strings may carry inline links written as [text](/path).
// `steps` render as a numbered list after the section's paragraphs; `art` draws one illustration beside each step.
export type Doc = {
  slug: string;
  group: "Get set up" | "Run the program" | "For students" | "Settings and trust";
  title: string;
  description: string;
  sections: { heading: string; body: string[]; steps?: string[]; platform?: Platform; art?: Art[] }[];
};
