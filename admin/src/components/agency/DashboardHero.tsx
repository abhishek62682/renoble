import { PageHeader } from "@/components/agency/common";
import { useNow } from "@/hooks/use-now";

const PROMPTS = [
  "What's on your mind today?", // Sunday
  "New week. What will you move forward first?",
  "What's the one thing to finish today?",
  "Halfway there. What needs your focus?",
  "What can you close today?",
  "What do you want wrapped up before the weekend?",
  "What's on your mind today?",
];

const greeting = (hour: number) =>
  hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

/** Dashboard welcome: greeting and a message for the day. */
export function DashboardHero({ name }: { name?: string }) {
  const now = useNow();
  return <PageHeader title={`${greeting(now.getHours())}${name ? `, ${name}` : ""}`} description={PROMPTS[now.getDay()]} />;
}
