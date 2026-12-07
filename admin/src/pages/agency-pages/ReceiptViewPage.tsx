import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/agency/BackButton";
import { Skeleton } from "@/components/ui/skeleton";
import { getDocument } from "@/config/api/agency.api";
import { EmptyState } from "@/components/agency/common";
import { PreviewPanel } from "@/components/documents/PreviewPanel";
import { printDocument } from "@/components/documents/DocumentSheet";
import { idOf } from "@/types/agency";

/** Read-only view of an issued receipt (receipts are never edited). */
export default function ReceiptViewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const { data, isLoading, isError } = useQuery({ queryKey: ["document", id], queryFn: () => getDocument(id) });
  useEffect(() => { if (data && sp.get("print")) { const t = setTimeout(() => printDocument(data.number), 600); return () => clearTimeout(t); } }, [data, sp]);
  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !data) return <EmptyState text="Receipt not found." action={<Button size="sm" onClick={() => navigate("/dashboard/payments")}>Back</Button>} />;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BackButton to={`/dashboard/projects/${idOf(data.project!)}`} label="Back to project" />
          <div className="leading-tight">
            <div className="text-[12px] text-muted-foreground">Receipt</div>
            <h2 className="text-[17px] font-semibold">{data.number?.replace(/^RENOBLE-/, "")}</h2>
          </div>
        </div>
        <Button className="h-10 rounded-full px-5" onClick={() => printDocument(data.number)}><Download className="h-4 w-4" /> Download PDF</Button>
      </div>
      <div className="h-[calc(100vh-190px)] min-h-[520px] overflow-hidden rounded-2xl border"><PreviewPanel doc={data} /></div>
    </div>
  );
}
