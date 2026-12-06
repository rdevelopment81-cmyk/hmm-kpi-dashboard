import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  readCachedOrgSettings,
  useOrgSettings,
  type PublicOrgSettings,
} from "@/hooks/use-org-settings";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "KPI HMM FEB UNPAK — Sistem Kinerja Anggota" },
      {
        name: "description",
        content:
          "Platform pengelolaan KPI, absensi, dan jobdesk untuk Himpunan Mahasiswa Manajemen FEB UNPAK.",
      },
    ],
  }),
});

function Landing() {
  const { data: orgSettings, isLoading } = useOrgSettings();
  const [cachedSettings, setCachedSettings] = useState<PublicOrgSettings | null>(null);

  useEffect(() => {
    setCachedSettings(readCachedOrgSettings());
  }, []);

  const effectiveSettings = orgSettings ?? cachedSettings;
  const showHeroSkeleton = !effectiveSettings && isLoading;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/hmm-logo.png"
              alt="Logo HMM FEB UNPAK"
              className="h-10 w-auto max-h-10 object-contain rounded-md shrink-0 shadow-sm"
            />
            <div>
              <p className="text-sm font-semibold leading-tight">
                {effectiveSettings?.cabinet_name ?? "HMM FEB UNPAK"}
              </p>
              <p className="text-xs text-muted-foreground">
                {effectiveSettings?.period_name ?? "Himpunan Mahasiswa Manajemen"}
              </p>
            </div>
          </div>
          <Link to="/auth">
            <Button>Masuk</Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <section className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <span className="inline-flex rounded-full bg-accent/30 px-3 py-1 text-xs font-semibold text-accent-foreground">
              {effectiveSettings?.cabinet_name ?? "Himpunan Mahasiswa Manajemen FEB UNPAK"} ·{" "}
              {effectiveSettings?.period_name ?? "Periode Kepengurusan"}
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-tight md:text-5xl">
              Key Performance Indikator
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Absensi, Verifikasi jobdesk dan dashboard KPI
            </p>
            <div className="mt-6 flex gap-3">
              <Link to="/auth">
                <Button size="lg">Mulai sekarang</Button>
              </Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl shadow-xl border border-border/50 bg-muted/40">
            {showHeroSkeleton ? (
              <div className="aspect-[16/10] w-full animate-pulse bg-muted" />
            ) : (
              <img
                src={effectiveSettings?.hero_image_url || "/hero-image.jpg"}
                alt={`Foto Bersama Pengurus ${effectiveSettings?.cabinet_name ?? "HMM FEB UNPAK"}`}
                className="h-full w-full object-cover"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.src.endsWith("/hero-image.jpg")) {
                    img.src = "/hero-image.jpg";
                  }
                }}
              />
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} HMM FEB Universitas Pakuan
      </footer>
    </div>
  );
}
