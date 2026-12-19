"use client";

import { cn } from "@/lib/cn";
import { buttonVariants } from "./button-styles";
import { Spinner, useDelayed } from "./feedback";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ink" | "quiet" | "outline";
  size?: "sm" | "row" | "md" | "lg" | "sheet" | "pill";
  pending?: boolean; // busy: disabled at once, the spinner replaces the label only after 200ms
};

export function Button({ variant = "quiet", size = "sm", pending, className, children, disabled, ...rest }: Props) {
  const spin = useDelayed(!!pending);
  return (
    <button
      {...rest}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(
        buttonVariants({ variant, size }),
        "disabled:pointer-events-none disabled:opacity-40",
        pending && "disabled:opacity-100",
        className,
      )}
    >
      {spin ? (
        <>
          <span className="invisible contents">{children}</span>
          <span className="absolute inset-0 grid place-items-center">
            <Spinner />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
