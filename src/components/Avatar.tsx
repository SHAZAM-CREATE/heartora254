import { cn } from "@/lib/utils";

export function Avatar({
  url,
  name,
  className,
}: {
  url: string | null;
  name: string;
  className?: string;
}) {
  if (url) {
    return (
      <img
        src={url}
        alt={`${name}'s profile picture`}
        loading="lazy"
        className={cn("aspect-square object-cover", className)}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-gradient-primary flex aspect-square items-center justify-center font-display text-4xl font-semibold text-primary-foreground",
        className,
      )}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}
