"use server";

import { getKioskCode } from "@/db";

export async function refreshKioskCode(shiftId: string) {
  return getKioskCode(shiftId);
}
