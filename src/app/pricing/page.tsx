import type { Metadata } from "next";
import { publicMetadata } from "@/features/home/meta";
import { Pricing } from "@/features/home/pricing";

export const metadata: Metadata = publicMetadata("/pricing", "Pricing", "Gatsby is free forever for students, free for schools in the limited beta, and priced by conversation for districts.");

export default function Page() {
  return <Pricing />;
}
