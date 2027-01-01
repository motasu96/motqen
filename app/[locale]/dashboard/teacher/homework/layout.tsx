import { notFound } from "next/navigation";
import { HOMEWORK_ENABLED } from "@/lib/features";

export default function HomeworkLayout({ children }: { children: React.ReactNode }) {
  if (!HOMEWORK_ENABLED) notFound();
  return children;
}
