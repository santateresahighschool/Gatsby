import { ViewHeader } from "@/features/teacher/header";
import { Skeleton } from "@/ui/skeleton";

export default function Loading() {
  return <Skeleton header={<ViewHeader crumbs={["Purchases"]} />} rows={6} row={64} className="mx-auto w-full max-w-2xl" />;
}
