// One article: a question a teacher types into a search box, answered in the first paragraph (the lede).
// `sections` are the steps; the page numbers them ("Step 1: ..."), so headings are written without the prefix.
// `fits` is the "Where Gatsby fits" section: how Gatsby does this job, one paragraph per string.
// Paragraph strings may carry inline links written as [text](/path).
export type Guide = {
  slug: string;
  title: string;
  description: string;
  answer: string;
  sections: { heading: string; body: string[] }[];
  fits: string[];
  faq: { q: string; a: string }[];
  related: string[];
};

export const SITE = "https://ourgatsby.com";
export const UPDATED = "2026-12-18";
