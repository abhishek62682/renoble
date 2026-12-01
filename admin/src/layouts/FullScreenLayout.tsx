import { Outlet } from "react-router-dom";
import { SessionGate } from "@/components/SessionGate";
import "../theme.css";

/** Signed-in pages that take the whole screen (no sidebar), e.g. the quotation / invoice builder. */
export default function FullScreenLayout() {
  return (
    <SessionGate>
      <Outlet />
    </SessionGate>
  );
}
