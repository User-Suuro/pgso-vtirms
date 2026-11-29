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
      className={`rounded-xl p-4 text-left transition-all duration-150 ease-out cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        isSelected
          ? "border-2 border-primary bg-primary/5 shadow-xs"
          : "border border-border bg-card hover:border-primary/50 hover:bg-muted/30"
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-sm text-foreground leading-tight">
            {role.title}
          </h3>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 border ${
              isSelected
                ? "bg-primary text-primary-foreground border-transparent"
                : "bg-muted text-muted-foreground border-border"
            }`}
          >
            {role.badge}
          </span>
        </div>

        <ul className="space-y-1.5 text-xs text-muted-foreground">
          {role.features.map((feature) => (
            <li key={feature} className="flex items-center gap-2 leading-snug min-w-0">
              <span className="text-primary shrink-0">&bull;</span>
              <span className="truncate" title={feature}>
                {feature}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
