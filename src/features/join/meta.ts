import type { Metadata } from "next";

// What a pasted join link previews as in a class chat. A dead or unknown link says nothing about any school.
export const joinPitch = (kind: "student" | "staff") => (kind === "staff" ? "Join your school's volunteer shifts as staff." : "Sign up for volunteer shifts and track your hours.");

export function joinMetadata(info: { name: string; kind: "student" | "staff" } | null): Metadata {
  const robots = { index: false, follow: false };
  if (!info) return { title: "Join", robots };
  const title = `${info.name} on Gatsby`;
  const description = joinPitch(info.kind);
  return { title: { absolute: title }, description, robots, openGraph: { type: "website", title, description, siteName: "Gatsby" } };
}
