// One docs page. Paragraph and step strings may carry inline links written as [text](/path).
// `steps` render as a numbered list after the section's paragraphs.
export type Doc = {
  slug: string;
  group: "Get set up" | "Run the program" | "For students" | "Settings and trust";
  title: string;
  description: string;
  sections: { heading: string; body: string[]; steps?: string[] }[];
};
