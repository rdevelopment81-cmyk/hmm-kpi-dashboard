import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PublicOrgSettings {
  cabinet_name: string;
  period_name: string;
  signatory_label: string;
  hero_image_url: string | null;
  require_registration_code: boolean;
  attendance_weight: number;
  jobdesk_weight: number;
}

export const DEFAULT_ORG_SETTINGS: PublicOrgSettings = {
  cabinet_name: "HMM FEB UNPAK",
  period_name: "Periode Kepengurusan",
  signatory_label: "Ketua Umum / HR Admin",
  hero_image_url: null,
  require_registration_code: false,
  attendance_weight: 0.5,
  jobdesk_weight: 0.5,
};

export function useOrgSettings() {
  return useQuery({
    queryKey: ["public_org_settings"],
    staleTime: 60_000,
    queryFn: async (): Promise<PublicOrgSettings> => {
      const { data, error } = await supabase
        .from("kpi_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (error || !data) {
        return DEFAULT_ORG_SETTINGS;
      }

      const row = data as Record<string, unknown>;
      return {
        cabinet_name:
          typeof row.cabinet_name === "string" && row.cabinet_name.trim()
            ? row.cabinet_name
            : DEFAULT_ORG_SETTINGS.cabinet_name,
        period_name:
          typeof row.period_name === "string" && row.period_name.trim()
            ? row.period_name
            : DEFAULT_ORG_SETTINGS.period_name,
        signatory_label:
          typeof row.signatory_label === "string" && row.signatory_label.trim()
            ? row.signatory_label
            : DEFAULT_ORG_SETTINGS.signatory_label,
        hero_image_url:
          typeof row.hero_image_url === "string" && row.hero_image_url.trim()
            ? row.hero_image_url
            : null,
        require_registration_code: Boolean(row.require_registration_code),
        attendance_weight: Number(row.attendance_weight ?? DEFAULT_ORG_SETTINGS.attendance_weight),
        jobdesk_weight: Number(row.jobdesk_weight ?? DEFAULT_ORG_SETTINGS.jobdesk_weight),
      };
    },
  });
}
