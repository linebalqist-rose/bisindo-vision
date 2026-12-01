
import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  title: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  highlight?: boolean;
};

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
  highlight = false,
}: StatCardProps) {
  return (
    <div className="panel panel-hover p-5">
      <div className="flex items-center justify-between gap-3">

        <p className="text-sm font-medium text-muted">
          {title}
        </p>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon size={20} strokeWidth={1.8} />
        </div>

      </div>

      <p
        className={`mt-4 font-mono text-3xl font-bold tracking-tight ${
          highlight
            ? "text-primary"
            : "text-foreground"
        }`}
      >
        {value}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-muted">
        {description}
      </p>

    </div>
  );
}
