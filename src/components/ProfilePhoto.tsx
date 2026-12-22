import { useState } from "react";
import { cn } from "@/lib/utils";

/** Reserved portrait space and a lightweight loading/failure fallback. */
export function ProfilePhoto({
  url,
  name,
  priority = false,
  className,
}: {
  url: string | null;
  name: string;
  priority?: boolean;
  className?: string;
}) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const available = Boolean(url && failedUrl !== url);
  return (
    <div className={cn("relative aspect-[4/5] overflow-hidden bg-secondary", className)}>
      {available ? (
        <>
          {loadedUrl !== url ? (
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-muted motion-reduce:animate-none"
            />
          ) : null}
          <img
            src={url ?? ""}
            alt={`${name || "Member"}'s profile picture`}
            width={400}
            height={500}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            onLoad={() => setLoadedUrl(url)}
            onError={() => setFailedUrl(url)}
            className={cn(
              "absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
              loadedUrl === url ? "opacity-100" : "opacity-0",
            )}
          />
        </>
      ) : (
        <div
          role="img"
          aria-label={`${name || "Member"}'s profile picture unavailable`}
          className="flex h-full items-center justify-center font-display text-4xl font-semibold text-secondary-foreground"
        >
          {name.trim().charAt(0).toUpperCase() || "?"}
        </div>
      )}
    </div>
  );
}
