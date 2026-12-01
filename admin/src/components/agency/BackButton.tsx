import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

/** Square back button that sits to the left of a page title. */
export function BackButton({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0 rounded-lg">
      <Link to={to} aria-label={label} title={label}>
        <ArrowLeft className="h-4 w-4" />
      </Link>
    </Button>
  );
}
