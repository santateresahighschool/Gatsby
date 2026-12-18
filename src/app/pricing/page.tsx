import type { Metadata } from "next";
import { Pricing } from "@/features/home/pricing";

export const metadata: Metadata = {
  title: { absolute: "Gatsby · Pricing" },
  description: "Gatsby is free forever for students, free for schools in the limited beta, and priced by conversation for districts.",
};

export default function Page() {
  return <Pricing />;
}
