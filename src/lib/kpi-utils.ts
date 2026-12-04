export type PeriodPreset = "all" | "month" | "3m" | "6m" | "1y" | "custom";

export interface KpiMetrics {
  attendance_pct: number;
  jobdesk_pct: number;
  total_meetings: number;
  attended: number;
  total_jobs: number;
  approved_jobs: number;
  kpi_score: number;
}

export function getKesimpulan(score: number): {
  label: "Hijau" | "Kuning" | "Merah";
  className: string;
} {
  if (score >= 70) {
    return {
      label: "Hijau",
      className:
        "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800",
    };
  }
  if (score >= 40) {
    return {
      label: "Kuning",
      className:
        "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800",
    };
  }
  return {
    label: "Merah",
    className:
      "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800",
  };
}

export function calculateKpiScore(
  attended: number,
  totalMeetings: number,
  approvedJobs: number,
  totalJobs: number,
  attendanceWeight = 0.5,
  jobdeskWeight = 0.5,
): KpiMetrics {
  const attPct =
    totalMeetings > 0 ? Math.min((attended / totalMeetings) * 100, 100) : 0;
  const jobPct =
    totalJobs > 0 ? Math.min((approvedJobs / totalJobs) * 100, 100) : 0;

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const attendance_pct = round2(attPct);
  const jobdesk_pct = round2(jobPct);
  const kpi_score = round2(attPct * attendanceWeight + jobPct * jobdeskWeight);

  return {
    attendance_pct,
    jobdesk_pct,
    total_meetings: totalMeetings,
    attended,
    total_jobs: totalJobs,
    approved_jobs: approvedJobs,
    kpi_score,
  };
}

export function summarizeKpiRows(scores: number[]): {
  total: number;
  avg: number;
  hijau: number;
  kuning: number;
  merah: number;
} {
  const total = scores.length;
  if (total === 0) {
    return { total: 0, avg: 0, hijau: 0, kuning: 0, merah: 0 };
  }
  const sum = scores.reduce((acc, s) => acc + s, 0);
  return {
    total,
    avg: Number((sum / total).toFixed(1)),
    hijau: scores.filter((s) => s >= 70).length,
    kuning: scores.filter((s) => s >= 40 && s < 70).length,
    merah: scores.filter((s) => s < 40).length,
  };
}

function formatYmd(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getJakartaToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function getPeriodDateRange(
  preset: PeriodPreset,
  todayStr: string = getJakartaToday(),
  customFrom?: string,
  customTo?: string,
): { fromDate: string | null; toDate: string | null; label: string } {
  if (preset === "all") {
    return { fromDate: null, toDate: null, label: "Semua Periode" };
  }

  if (preset === "custom") {
    const from = customFrom?.trim() || null;
    const to = customTo?.trim() || null;
    if (from && to) return { fromDate: from, toDate: to, label: `${from} s/d ${to}` };
    if (from) return { fromDate: from, toDate: null, label: `Mulai ${from}` };
    if (to) return { fromDate: null, toDate: to, label: `Sampai ${to}` };
    return { fromDate: null, toDate: null, label: "Semua Periode" };
  }

  const [yStr, mStr] = todayStr.split("-");
  const year = Number(yStr);
  const month = Number(mStr);

  if (preset === "month") {
    const fromDate = formatYmd(year, month, 1);
    return { fromDate, toDate: todayStr, label: `Bulan Ini (${fromDate} s/d ${todayStr})` };
  }

  const monthsBack = preset === "3m" ? 2 : preset === "6m" ? 5 : 11;
  const totalMonths = year * 12 + (month - 1) - monthsBack;
  const startYear = Math.floor(totalMonths / 12);
  const startMonth = (totalMonths % 12) + 1;
  const fromDate = formatYmd(startYear, startMonth, 1);

  const presetNames: Record<"3m" | "6m" | "1y", string> = {
    "3m": "3 Bulan Terakhir",
    "6m": "6 Bulan Terakhir",
    "1y": "1 Tahun / Periode",
  };

  return {
    fromDate,
    toDate: todayStr,
    label: `${presetNames[preset]} (${fromDate} s/d ${todayStr})`,
  };
}

export function isJobdeskDone(status: string): boolean {
  return status === "disetujui" || status === "diajukan";
}

export function formatWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

export function sanitizeStorageFilename(filename: string): string {
  const cleaned = filename.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned || "file";
}
