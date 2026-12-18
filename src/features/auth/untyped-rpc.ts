import type { SupabaseClient } from "@supabase/supabase-js";

// Calls an RPC that src/lib/supabase/types.ts does not know yet. Delete this once the types are regenerated after migration 20261224070000.
export function untypedRpc<T>(supabase: SupabaseClient<never>, fn: string, args?: object) {
  const call = supabase.rpc as unknown as (fn: string, args?: object) => PromiseLike<{ data: T | null; error: unknown }>;
  return call.call(supabase, fn, args);
}
