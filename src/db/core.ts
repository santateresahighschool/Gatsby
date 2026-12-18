import "server-only";
import { createClient } from "@/lib/supabase/server";
import { words } from "@/lib/errors";

// TODO(F3): the door core lands with ctx() and service(); this file is only the call(), rows() and page() part of it.

export type Result<T> = { ok: true; data: T } | { ok: false; code: string; error: string };

const BROKE = "Something went wrong. Try again.";
type Rpc = (f: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

// One RPC as the signed-in person. Postgres raises a named code; the copy for it lives in src/lib/errors.ts.
export async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<Result<T>> {
  try {
    const supabase = await createClient();
    const { data, error } = await (supabase.rpc.bind(supabase) as unknown as Rpc)(fn, args);
    if (!error) return { ok: true, data: data as T };
    return { ok: false, code: error.message, error: words(error.message, BROKE) };
  } catch {
    return { ok: false, code: "unknown", error: BROKE };
  }
}

// The rows of a select, or a throw: a failed read is never an empty list, and a result that reaches the cap means a missing scope.
export function rows<T>(r: { data: T[] | null; error: { message: string } | null }, cap = 1000): T[] {
  if (r.error || !r.data) throw new Error(r.error?.message ?? "no_data");
  if (r.data.length >= cap) throw new Error("row_cap");
  return r.data;
}

// A page size, from 1 to 200.
export const page = (limit = 200): number => (Number.isFinite(limit) ? Math.min(200, Math.max(1, Math.floor(limit))) : 200);
