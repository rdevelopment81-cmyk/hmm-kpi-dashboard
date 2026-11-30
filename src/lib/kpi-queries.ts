import { supabase } from "@/integrations/supabase/client";

export async function fetchAllKpiMap(
  profileIds: string[],
  fromDate: string | null = null,
  toDate: string | null = null,
): Promise<{ map: Record<string, any>; usedBatch: boolean }> {
  const { data: batchData, error } = await supabase.rpc("calculate_all_kpi", {
    _from_date: fromDate,
    _to_date: toDate,
  });

  if (!error && Array.isArray(batchData)) {
    const map: Record<string, any> = {};
    batchData.forEach((row: any) => {
      map[row.profile_id] = row;
    });
    return { map, usedBatch: true };
  }

  const fallbackMap: Record<string, any> = {};
  await Promise.all(
    profileIds.map(async (id) => {
      try {
        const { data } = await supabase.rpc("calculate_kpi", { _profile_id: id });
        fallbackMap[id] = data as any;
      } catch {
        fallbackMap[id] = {};
      }
    }),
  );
  return { map: fallbackMap, usedBatch: false };
}
