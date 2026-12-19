export type Answer = "yes" | "no" | "maybe";

const YES = new Set(["yes", "y", "yep", "yeah", "yea", "yup", "sure", "ok", "okay", "definitely", "absolutely", "ye"]);
const NO = new Set(["no", "n", "nope", "nah", "cant", "cannot", "sorry"]);
const MAYBE = new Set(["maybe", "m", "perhaps", "possibly", "idk", "unsure"]);

// Reads a texted answer to "Reply Yes, No or Maybe." from the first word, so "yes I can" and "Yes!!" count and "not sure" is Maybe.
export function parseAnswer(reply: string): Answer | null {
  const t = reply.toLowerCase().replace(/can['’]t/g, "cant").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (/^(not sure|i dont know|dont know|not certain)\b/.test(t)) return "maybe";
  if (/^(i |we )?(cant|cannot|can not|wont|will not|dont think)\b/.test(t)) return "no";
  const first = t.split(" ")[0];
  if (YES.has(first)) return "yes";
  if (NO.has(first)) return "no";
  if (MAYBE.has(first)) return "maybe";
  return null;
}
