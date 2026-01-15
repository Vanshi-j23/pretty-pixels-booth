import { cn } from "@/lib/utils";

interface FloatingHeartsProps {
  className?: string;
  count?: number;
}

export const FloatingHearts = ({ className, count = 5 }: FloatingHeartsProps) => {
  return (
    <div className={cn("absolute inset-0 pointer-events-none overflow-hidden", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className="absolute text-primary/40 animate-float"
          style={{
            left: `${10 + i * 20}%`,
            top: `${5 + (i % 3) * 10}%`,
            animationDelay: `${i * 0.5}s`,
            fontSize: `${12 + (i % 3) * 4}px`,
          }}
        >
          {i % 2 === 0 ? "♡" : "✧"}
        </span>
      ))}
    </div>
  );
};

interface HeartConfettiProps {
  active: boolean;
}

export const HeartConfetti = ({ active }: HeartConfettiProps) => {
  if (!active) return null;

  return (
    <div className="confetti-wrap">
      {Array.from({ length: 18 }).map((_, i) => (
        <div
          key={i}
          className="confetti"
          style={{
            left: `${(i * 100) / 18}%`,
            top: `${(i % 5) * 8}%`,
            animationDelay: `${i * 50}ms`,
          }}
        >
          {i % 4 === 0 ? "💕" : i % 4 === 1 ? "✨" : i % 4 === 2 ? "🎀" : "♡"}
        </div>
      ))}
    </div>
  );
};

export const HeartIcon = ({ className }: { className?: string }) => (
  <span className={cn("text-primary", className)}>♡</span>
);

export default FloatingHearts;
