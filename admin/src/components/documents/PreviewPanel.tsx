import type { ComponentProps } from "react";
import { DocumentSheet } from "@/components/documents/DocumentSheet";
import { ScaledSheet } from "@/components/documents/ScaledSheet";

/** The document shown as it prints: one A4 page on a plain background. */
export function PreviewPanel({ doc, className = "" }: { doc: ComponentProps<typeof DocumentSheet>["doc"]; className?: string }) {
  return (
    <section className={`h-full min-w-0 overflow-y-auto overscroll-contain bg-muted/50 px-4 py-6 sm:px-8 print:overflow-visible print:bg-transparent print:p-0 ${className}`}>
      <div className="mx-auto w-full max-w-[720px] overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-black/5 print:max-w-none print:rounded-none print:shadow-none print:ring-0">
        <ScaledSheet doc={doc} />
      </div>
    </section>
  );
}
