import { redirect } from "next/navigation";
import { SignIn } from "@/features/auth/sign-in";
import { claimAndRoute } from "@/features/auth/claim";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(await claimAndRoute());
  return <SignIn />;
}
