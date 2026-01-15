import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface CoquetteCardProps {
  children: ReactNode;
  className?: string;
  withBow?: boolean;
  withHearts?: boolean;
}

export const CoquetteCard = ({
  children,
  className,
  withBow = false,
  withHearts = false,
}: CoquetteCardProps) => {
  return (
    <div
      className={cn(
        "relative coquette-card p-5 sm:p-6",
        withHearts && "heart-pattern",
        className
      )}
    >
      {withBow && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-2xl z-10">
          🎀
        </span>
      )}
      {children}
    </div>
  );
};

export default CoquetteCard;
