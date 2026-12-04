import { describe, expect, it } from "vitest";
import {
  calculateKpiScore,
  formatWhatsAppPhone,
  getKesimpulan,
  getPeriodDateRange,
  isJobdeskDone,
  sanitizeStorageFilename,
  summarizeKpiRows,
} from "./kpi-utils";

describe("getKesimpulan", () => {
  it("returns Hijau for score >= 70", () => {
    expect(getKesimpulan(70).label).toBe("Hijau");
    expect(getKesimpulan(100).label).toBe("Hijau");
  });

  it("returns Kuning for score between 40 and 69.99", () => {
    expect(getKesimpulan(40).label).toBe("Kuning");
    expect(getKesimpulan(69.99).label).toBe("Kuning");
  });

  it("returns Merah for score < 40", () => {
    expect(getKesimpulan(39.99).label).toBe("Merah");
    expect(getKesimpulan(0).label).toBe("Merah");
  });
});

describe("calculateKpiScore", () => {
  it("computes attendance, jobdesk, and weighted KPI score accurately", () => {
    const result = calculateKpiScore(8, 10, 1, 2, 0.5, 0.5);
    expect(result.attendance_pct).toBe(80);
    expect(result.jobdesk_pct).toBe(50);
    expect(result.kpi_score).toBe(65);
  });

  it("supports custom weights", () => {
    const result = calculateKpiScore(5, 10, 4, 4, 0.4, 0.6);
    expect(result.attendance_pct).toBe(50);
    expect(result.jobdesk_pct).toBe(100);
    expect(result.kpi_score).toBe(80);
  });

  it("caps percentages at 100 and handles zero totals safely", () => {
    expect(calculateKpiScore(12, 10, 5, 4).kpi_score).toBe(100);
    expect(calculateKpiScore(0, 0, 0, 0)).toEqual({
      attendance_pct: 0,
      jobdesk_pct: 0,
      total_meetings: 0,
      attended: 0,
      total_jobs: 0,
      approved_jobs: 0,
      kpi_score: 0,
    });
  });
});

describe("summarizeKpiRows", () => {
  it("handles empty list", () => {
    expect(summarizeKpiRows([])).toEqual({
      total: 0,
      avg: 0,
      hijau: 0,
      kuning: 0,
      merah: 0,
    });
  });

  it("aggregates total, average, and category counts", () => {
    expect(summarizeKpiRows([85, 70, 55, 20])).toEqual({
      total: 4,
      avg: 57.5,
      hijau: 2,
      kuning: 1,
      merah: 1,
    });
  });
});

describe("getPeriodDateRange", () => {
  it("computes presets relative to Jakarta today including year rollover", () => {
    expect(getPeriodDateRange("all", "2026-02-15")).toEqual({
      fromDate: null,
      toDate: null,
      label: "Semua Periode",
    });

    expect(getPeriodDateRange("month", "2026-02-15")).toMatchObject({
      fromDate: "2026-02-01",
      toDate: "2026-02-15",
    });

    expect(getPeriodDateRange("3m", "2026-02-15")).toMatchObject({
      fromDate: "2025-12-01",
      toDate: "2026-02-15",
    });

    expect(getPeriodDateRange("6m", "2026-02-15")).toMatchObject({
      fromDate: "2025-09-01",
      toDate: "2026-02-15",
    });

    expect(getPeriodDateRange("1y", "2026-02-15")).toMatchObject({
      fromDate: "2025-03-01",
      toDate: "2026-02-15",
    });
  });

  it("handles custom date ranges", () => {
    expect(getPeriodDateRange("custom", "2026-11-30", "2026-10-01", "2026-11-30")).toEqual({
      fromDate: "2026-10-01",
      toDate: "2026-11-30",
      label: "2026-10-01 s/d 2026-11-30",
    });
  });
});

describe("isJobdeskDone", () => {
  it("recognizes completed vs pending statuses", () => {
    expect(isJobdeskDone("disetujui")).toBe(true);
    expect(isJobdeskDone("diajukan")).toBe(true);
    expect(isJobdeskDone("ditugaskan")).toBe(false);
    expect(isJobdeskDone("ditolak")).toBe(false);
  });
});

describe("formatWhatsAppPhone", () => {
  it("normalizes Indonesian phone numbers", () => {
    expect(formatWhatsAppPhone("0812-3456-7890")).toBe("6281234567890");
    expect(formatWhatsAppPhone("+62 812 3456 7890")).toBe("6281234567890");
    expect(formatWhatsAppPhone("")).toBeNull();
    expect(formatWhatsAppPhone(null)).toBeNull();
  });
});

describe("sanitizeStorageFilename", () => {
  it("replaces spaces and unsafe characters with underscores", () => {
    expect(sanitizeStorageFilename("Laporan Proker #1 (Final).pdf")).toBe(
      "Laporan_Proker__1__Final_.pdf",
    );
    expect(sanitizeStorageFilename("   ")).toBe("file");
  });
});
