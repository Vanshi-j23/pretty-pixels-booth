import { cn } from "@/lib/utils";

interface SparklesProps {
  className?: string;
}

export const Sparkles = ({ className }: SparklesProps) => (
  <span className={cn("inline-flex items-center gap-1", className)}>
    <span className="animate-sparkle text-primary/60" style={{ animationDelay: "0s" }}>✦</span>
    <span className="animate-sparkle text-primary/80" style={{ animationDelay: "0.3s" }}>✧</span>
    <span className="animate-sparkle text-primary/60" style={{ animationDelay: "0.6s" }}>✦</span>
  </span>
);

export const StarDecoration = ({ className }: { className?: string }) => (
  <span className={cn("text-primary/50 animate-sparkle", className)}>✧</span>
);

export default Sparkles;
