import { Skeleton as Base } from "@/ui/skeleton";
import { Header } from "./header";

// The student screens' skeleton: the shared one under the student header.
export function Skeleton({ title, rows, row, hero }: { title: string; rows: number; row?: number; hero?: boolean }) {
  return <Base header={<Header title={title} />} rows={rows} row={row} hero={hero} />;
}
