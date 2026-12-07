import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { getSettings } from "@/config/api/agency.api";
import { BankAccounts } from "@/components/agency/BankAccounts";

/** The bank accounts clients pay into, each with its own UPI QR code. */
export default function BankAccountsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  if (isLoading || !data) return <Skeleton className="h-96 w-full rounded-2xl" />;
  return <BankAccounts settings={data} />;
}
