import { Badge } from "@/components/ui/badge";
import type { RoleOption } from "@/types/user.types";

interface RoleCardProps {
  role: RoleOption;
  isSelected: boolean;
  onSelect: () => void;
}

export function RoleCard({ role, isSelected, onSelect }: RoleCardProps) {
  return (
    <div
      role="radio"
      tabIndex={0}
      aria-checked={isSelected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`rounded-xl p-4 text-left transition-all duration-150 ease-out cursor-pointer flex flex-col justify-between active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        isSelected
          ? "border-2 border-primary bg-primary/5 ring-1 ring-primary/20 shadow-xs"
          : "border-2 border-border bg-card hover:border-primary/50 hover:bg-muted/30 shadow-2xs"
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-sm text-foreground leading-tight">
            {role.title}
          </h3>
          <Badge
            variant="outline"
            className={`text-xs font-bold px-2 py-0 shrink-0 ${
              isSelected
                ? "bg-primary text-primary-foreground border-transparent"
                : "bg-muted text-muted-foreground border-border"
            }`}
          >
            {role.badge}
          </Badge>
        </div>

        <ul className="space-y-1 text-xs text-muted-foreground">
          {role.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 leading-relaxed">
              <span className="text-primary font-bold">•</span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
