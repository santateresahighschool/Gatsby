import { cn } from "@/lib/cn";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ink" | "quiet" | "outline";
  size?: "sm" | "md" | "lg" | "pill";
};

const variants = {
  primary: "bg-accent text-white hover:bg-[oklch(0.46_0.13_290)]",
  ink: "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]",
  quiet: "text-ink-2 hover:bg-panel hover:text-ink",
  outline: "border border-line bg-bg text-ink hover:bg-panel",
};

const sizes = {
  sm: "h-7 rounded-control px-2.5 text-[13px] gap-1.5",
  md: "h-9 rounded-control px-3 text-[13px] gap-2",
  lg: "h-[52px] rounded-sheet px-5 text-base gap-3 w-full",
  pill: "hit h-10 rounded-full px-5 text-base gap-2 w-full",
};

export function Button({ variant = "quiet", size = "sm", className, ...rest }: Props) {
  return (
    <button
      {...rest}
      className={cn(
        "inline-flex items-center justify-center font-medium whitespace-nowrap transition-[transform,background-color,color] duration-150 ease-out-expo active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
        variants[variant],
        sizes[size],
        className,
      )}
    />
  );
}
