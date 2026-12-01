import { Button } from "@/components/ui/button";

/** Shown if a page crashes, instead of a blank or developer error screen. */
export function ErrorScreen() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-sm text-muted-foreground">Something went wrong on this page.</p>
      <div className="flex gap-2">
        <Button variant="theme" onClick={() => window.location.reload()}>Reload</Button>
        <Button variant="outline" onClick={() => window.location.assign("/")}>Go to dashboard</Button>
      </div>
    </div>
  );
}
