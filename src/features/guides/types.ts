// One guide: a question a teacher types into a search box, answered in the first paragraph.
// Paragraph strings may carry inline links written as [text](/path).
export type Guide = {
  slug: string;
  title: string;
  description: string;
  answer: string;
  sections: { heading: string; body: string[] }[];
  faq: { q: string; a: string }[];
  related: string[];
};

export const SITE = "https://ourgatsby.com";
export const UPDATED = "2026-12-18";
