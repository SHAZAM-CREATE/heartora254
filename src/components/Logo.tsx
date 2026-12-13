import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2" aria-label="heartora254 home">
      <span className="bg-gradient-primary inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-primary-foreground">
        <Heart className="size-5 fill-current" aria-hidden="true" />
      </span>
      <span className="font-display text-xl font-semibold tracking-tight text-foreground">
        heartora<span className="text-primary">254</span>
      </span>
    </Link>
  );
}
