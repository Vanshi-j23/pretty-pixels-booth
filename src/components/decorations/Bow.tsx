import { cn } from "@/lib/utils";

interface BowProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  color?: "primary" | "rose" | "blush";
}

export const Bow = ({ className, size = "md", color = "rose" }: BowProps) => {
  const sizeClasses = {
    sm: "text-lg",
    md: "text-2xl",
    lg: "text-4xl",
  };

  return (
    <span
      className={cn(
        sizeClasses[size],
        "inline-block animate-pulse-soft select-none",
        className
      )}
      aria-hidden="true"
    >
      🎀
    </span>
  );
};

export const BowDivider = ({ className }: { className?: string }) => (
  <div className={cn("flex items-center justify-center gap-3 py-2", className)}>
    <div className="h-px flex-1 bg-primary/30" />
    <Bow size="sm" />
    <div className="h-px flex-1 bg-primary/30" />
  </div>
);

export default Bow;
