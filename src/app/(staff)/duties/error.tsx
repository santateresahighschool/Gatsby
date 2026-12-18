"use client";

import { Button } from "@/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="px-5 pt-24">
      <p className="text-ink-2">Couldn&apos;t load. Try again.</p>
      <Button size="lg" variant="primary" className="mt-4 w-auto" onClick={reset}>
        Retry
      </Button>
    </div>
  );
}
