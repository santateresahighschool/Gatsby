"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Empty } from "@/ui/feedback";

// Inside the shell, so a failed screen leaves the rail and header standing. Retry refetches the route, then clears the error.
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  const router = useRouter();
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <Empty action="Retry" onAction={retry}>
      This screen didn&apos;t load.
    </Empty>
  );
}
