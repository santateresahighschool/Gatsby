import Link from "next/link";
import { buttonVariants } from "@/ui/button-styles";

export default function NotFound() {
  return (
    <main className="student mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center gap-6 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center">
      <h1 className="display text-[28px] leading-9">That shift isn&apos;t available.</h1>
      <Link href="/kiosk" className={buttonVariants({ variant: "ink", size: "lg" })}>
        Pick a shift
      </Link>
    </main>
  );
}
