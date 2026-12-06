import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, ScanLine, UserCheck, Search, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/use-current-user";

export const Route = createFileRoute("/_authenticated/absensi")({
  validateSearch: (search: Record<string, unknown>) => ({
    meetingId: typeof search.meetingId === "string" ? search.meetingId : undefined,
  }),
  component: AbsensiPage,
  head: () => ({ meta: [{ title: "Absensi — HMM FEB UNPAK" }] }),
});

interface LastTap {
  ok: boolean;
  name?: string;
  avatar?: string | null;
  status?: string;
  message: string;
}

const MANUAL_STATUS_OPTIONS = [
  { value: "hadir", label: "Hadir (Lupa / Tanpa Kartu)" },
  { value: "telat", label: "Telat (Manual)" },
  { value: "izin", label: "Izin" },
  { value: "sakit", label: "Sakit" },
] as const;

function getStatusBadgeClass(status?: string) {
  switch (status) {
    case "telat":
      return "bg-destructive text-destructive-foreground";
    case "izin":
      return "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300";
    case "sakit":
      return "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950 dark:text-sky-300";
    default:
      return "bg-emerald-600 text-white";
  }
}

function AbsensiPage() {
  const { meetingId: initialMeetingId } = Route.useSearch();
  const { data: user } = useCurrentUser();
  const qc = useQueryClient();
  const [meetingId, setMeetingId] = useState<string>(initialMeetingId ?? "");
  const [meetingSelectOpen, setMeetingSelectOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"rfid" | "manual">("rfid");
  const [value, setValue] = useState("");
  const [last, setLast] = useState<LastTap | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Manual attendance state
  const [memberSearch, setMemberSearch] = useState("");
  const [manualProfileId, setManualProfileId] = useState("");
  const [manualStatus, setManualStatus] = useState<"hadir" | "telat" | "izin" | "sakit">("hadir");
  const [manualNote, setManualNote] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);

  // Quick RFID registration state (for HR Admin when an unregistered card is tapped)
  const [unregisteredCard, setUnregisteredCard] = useState<string | null>(null);
  const [quickSearch, setQuickSearch] = useState("");
  const [quickProfileId, setQuickProfileId] = useState("");
  const [registeringQuick, setRegisteringQuick] = useState(false);

  const isHr = user?.roles.includes("hr_admin");
  const isHrOrKadiv = user?.roles.some((r) => r === "hr_admin" || r === "bph" || r === "kadiv");
  const isDewan = user?.roles.includes("dewan_kegiatan");
  const canUse = isHrOrKadiv || isDewan;

  const { data: managedProkerIds } = useQuery({
    queryKey: ["dewan-prokers", user?.userId],
    enabled: !!user?.userId && !isHrOrKadiv && !!isDewan,
    queryFn: async () => {
      const { data } = await supabase
        .from("proker_assignments")
        .select("proker_id")
        .eq("profile_id", user!.userId)
        .in("role_type", ["ketua_pelaksana", "sekretaris", "bendahara"]);
      return (data ?? []).map((r: { proker_id: string }) => r.proker_id);
    },
  });

  const { data: meetings } = useQuery({
    queryKey: ["meetings-active-list", isHrOrKadiv, managedProkerIds],
    enabled: !!canUse,
    queryFn: async () => {
      let query = supabase
        .from("meetings")
        .select("id,title,meeting_date,start_time,division_id,proker_id,divisions(code),prokers(name)")
        .order("meeting_date", { ascending: false })
        .limit(500);

      if (!isHrOrKadiv && isDewan) {
        if (!managedProkerIds || managedProkerIds.length === 0) return [];
        query = query.in("proker_id", managedProkerIds);
      }

      const { data } = await query;
      return data ?? [];
    },
  });

  const { data: members } = useQuery({
    queryKey: ["absensi-members-list"],
    enabled: !!canUse,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, nim, id_kartu, divisions(code)")
        .order("full_name");
      return data ?? [];
    },
  });

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members ?? [];
    return (members ?? []).filter(
      (m: any) =>
        m.full_name?.toLowerCase().includes(q) ||
        m.nim?.toLowerCase().includes(q) ||
        m.divisions?.code?.toLowerCase().includes(q),
    );
  }, [members, memberSearch]);

  const quickFilteredMembers = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    const list = (members ?? []).filter((m: any) => {
      if (!q) return true;
      return (
        m.full_name?.toLowerCase().includes(q) ||
        m.nim?.toLowerCase().includes(q) ||
        m.divisions?.code?.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a: any, b: any) => {
      const aHas = Boolean(a.id_kartu);
      const bHas = Boolean(b.id_kartu);
      if (aHas !== bHas) return aHas ? 1 : -1;
      return (a.full_name || "").localeCompare(b.full_name || "");
    });
  }, [members, quickSearch]);

  useEffect(() => {
    if (initialMeetingId) {
      setMeetingId(initialMeetingId);
    }
  }, [initialMeetingId]);

  useEffect(() => {
    if (activeTab === "rfid" && !meetingSelectOpen && !unregisteredCard) {
      inputRef.current?.focus();
    }
  }, [meetingId, activeTab, meetingSelectOpen, unregisteredCard]);

  useEffect(() => {
    if (!last || unregisteredCard) return;
    const t = setTimeout(() => setLast(null), 3000);
    return () => clearTimeout(t);
  }, [last, unregisteredCard]);

  function invalidateAttendanceQueries() {
    qc.invalidateQueries({ queryKey: ["attendance"] });
    qc.invalidateQueries({ queryKey: ["meetings"] });
    qc.invalidateQueries({ queryKey: ["proker_meetings"] });
    qc.invalidateQueries({ queryKey: ["kpi"] });
    qc.invalidateQueries({ queryKey: ["divRecap"] });
    qc.invalidateQueries({ queryKey: ["all-kpi"] });
  }

  function closeQuickRegister() {
    setUnregisteredCard(null);
    setQuickSearch("");
    setQuickProfileId("");
    setLast(null);
    setTimeout(() => {
      if (activeTab === "rfid") inputRef.current?.focus();
    }, 50);
  }

  async function handleTap() {
    const kartu = value.trim();
    setValue("");
    if (!meetingId) {
      inputRef.current?.focus();
      toast.error("Pilih rapat dulu");
      return;
    }
    if (!kartu) {
      inputRef.current?.focus();
      return;
    }

    const { data, error } = await supabase.rpc("record_attendance", {
      _meeting_id: meetingId,
      _id_kartu: kartu,
    });
    if (error) {
      setUnregisteredCard(null);
      setLast({ ok: false, message: error.message });
      inputRef.current?.focus();
      return;
    }
    const r = data as any;
    if (!r.ok) {
      const isUnknownCard = !r.profile && String(r.error || "").toLowerCase().includes("tidak terdaftar");
      if (isUnknownCard && isHr) {
        setUnregisteredCard(kartu);
        setQuickSearch("");
        setQuickProfileId("");
      } else {
        setUnregisteredCard(null);
        inputRef.current?.focus();
      }
      setLast({
        ok: false,
        message: r.error,
        name: r.profile?.full_name,
        avatar: r.profile?.avatar_url,
      });
      return;
    }
    setUnregisteredCard(null);
    setQuickSearch("");
    setQuickProfileId("");
    setLast({
      ok: true,
      name: r.profile.full_name,
      avatar: r.profile.avatar_url,
      status: r.status,
      message: "Absensi tercatat",
    });
    invalidateAttendanceQueries();
    inputRef.current?.focus();
  }

  async function handleQuickRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!meetingId || !unregisteredCard) return;
    if (!quickProfileId) {
      toast.error("Pilih pemilik kartu terlebih dahulu");
      return;
    }

    const targetMember = (members ?? []).find((m: any) => m.id === quickProfileId) as any;
    if (
      targetMember?.id_kartu &&
      !confirm(
        `${targetMember.full_name} sudah memiliki kartu (${targetMember.id_kartu}). Ganti dengan kartu baru (${unregisteredCard}) dan langsung absenkan?`,
      )
    ) {
      return;
    }

    setRegisteringQuick(true);
    const { data: regData, error: regErr } = await supabase.rpc("register_card", {
      _profile_id: quickProfileId,
      _id_kartu: unregisteredCard,
    });
    if (regErr) {
      setRegisteringQuick(false);
      toast.error(regErr.message);
      return;
    }
    const regRes = regData as { ok?: boolean; error?: string } | null;
    if (!regRes?.ok) {
      setRegisteringQuick(false);
      toast.error(regRes?.error || "Gagal mendaftarkan kartu RFID");
      return;
    }

    const { data: attData, error: attErr } = await supabase.rpc("record_attendance", {
      _meeting_id: meetingId,
      _id_kartu: unregisteredCard,
    });
    setRegisteringQuick(false);

    qc.invalidateQueries({ queryKey: ["absensi-members-list"] });
    qc.invalidateQueries({ queryKey: ["profiles-list"] });

    if (attErr) {
      toast.error(`Kartu terdaftar, tetapi absen gagal: ${attErr.message}`);
      closeQuickRegister();
      return;
    }

    const attRes = attData as any;
    if (!attRes?.ok) {
      if (attRes?.already && attRes?.profile) {
        toast.info(
          `Kartu terdaftar untuk ${attRes.profile.full_name} (sebelumnya sudah tercatat absen di rapat ini).`,
        );
      } else {
        toast.error(attRes?.error || "Kartu terdaftar, tetapi absensi gagal dicatat");
      }
      closeQuickRegister();
      return;
    }

    setUnregisteredCard(null);
    setQuickSearch("");
    setQuickProfileId("");
    setLast({
      ok: true,
      name: attRes.profile.full_name,
      avatar: attRes.profile.avatar_url,
      status: attRes.status,
      message: "Kartu baru terdaftar & absensi tercatat",
    });
    toast.success(
      `${attRes.profile.full_name}: Kartu ${unregisteredCard} terdaftar & ${String(attRes.status).toUpperCase()} tercatat!`,
    );
    invalidateAttendanceQueries();
    setTimeout(() => {
      if (activeTab === "rfid") inputRef.current?.focus();
    }, 50);
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!meetingId) {
      toast.error("Pilih rapat dulu");
      return;
    }
    if (!manualProfileId) {
      toast.error("Pilih anggota terlebih dahulu");
      return;
    }

    setSubmittingManual(true);
    const { data, error } = await supabase.rpc("record_manual_attendance", {
      _meeting_id: meetingId,
      _profile_id: manualProfileId,
      _status: manualStatus,
      _note: manualNote.trim() || null,
    });
    setSubmittingManual(false);

    if (error) {
      toast.error(error.message);
      setLast({ ok: false, message: error.message });
      return;
    }

    const r = data as any;
    if (!r.ok) {
      toast.error(r.error);
      setLast({
        ok: false,
        message: r.error,
        name: r.profile?.full_name,
        avatar: r.profile?.avatar_url,
      });
      return;
    }

    const msg = r.updated ? "Status absensi diperbarui" : "Absensi manual tercatat";
    toast.success(`${r.profile.full_name}: ${msg} (${r.status.toUpperCase()})`);
    setLast({
      ok: true,
      name: r.profile.full_name,
      avatar: r.profile.avatar_url,
      status: r.status,
      message: msg,
    });
    setManualProfileId("");
    setManualNote("");
    invalidateAttendanceQueries();
  }

  if (!canUse)
    return <p className="text-muted-foreground">Anda tidak memiliki akses ke halaman ini.</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Absensi Rapat/Kegiatan</h1>
        <p className="text-sm text-muted-foreground">
          Catat kehadiran via tap kartu RFID atau input manual (lupa kartu, izin, atau sakit).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pilih sesi Kegiatan</CardTitle>
        </CardHeader>
        <CardContent>
          <Label>Kegiatan aktif</Label>
          <Select
            value={meetingId}
            onValueChange={setMeetingId}
            open={meetingSelectOpen}
            onOpenChange={setMeetingSelectOpen}
          >
            <SelectTrigger className="mt-2">
              <SelectValue placeholder="Pilih kegiatan..." />
            </SelectTrigger>
            <SelectContent>
              {(meetings ?? []).map((m: any) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.title} — {m.meeting_date} {m.start_time?.slice(0, 5)}
                  {m.divisions?.code ? ` · ${m.divisions.code}` : ""}
                  {m.prokers?.name ? ` (${m.prokers.name})` : ""}
                </SelectItem>
              ))}
              {(meetings ?? []).length === 0 && (
                <div className="p-2 text-xs text-muted-foreground">
                  Belum ada rapat yang dapat dikelola.
                </div>
              )}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "rfid" | "manual")}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="rfid" className="gap-2">
            <ScanLine className="h-4 w-4" /> Tap Kartu RFID
          </TabsTrigger>
          <TabsTrigger value="manual" className="gap-2">
            <UserCheck className="h-4 w-4" /> Absensi Manual / Izin / Sakit
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rfid" className="mt-4">
          <Card className={meetingId ? "border-primary" : ""}>
            <CardContent className="p-8">
              <label className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <ScanLine className="h-4 w-4 text-primary" /> Tempelkan kartu ID di sini
              </label>
              <input
                ref={inputRef}
                autoFocus
                disabled={!meetingId}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleTap();
                  }
                }}
                onBlur={() => {
                  if (activeTab === "rfid" && !meetingSelectOpen && !unregisteredCard) {
                    setTimeout(() => {
                      if (!meetingSelectOpen && !unregisteredCard) inputRef.current?.focus();
                    }, 100);
                  }
                }}
                placeholder={meetingId ? "Menunggu tap kartu..." : "Pilih rapat terlebih dahulu"}
                className="w-full rounded-xl border-2 border-dashed border-primary/40 bg-background px-6 py-8 text-center text-3xl font-mono tracking-widest placeholder:text-lg placeholder:tracking-normal focus:border-primary focus:outline-none disabled:opacity-50"
              />
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Layar ini auto-fokus saat tab RFID aktif. Jangan tutup jendela selama rapat.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manual" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Input Kehadiran Manual</CardTitle>
              <CardDescription>
                Gunakan untuk anggota yang lupa/belum punya ID card, atau untuk mencatat Izin &
                Sakit. Status Izin dan Sakit tercatat di daftar hadir tetapi tidak dihitung hadir
                pada KPI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Cari Anggota</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      placeholder="Filter nama, NPM, atau divisi..."
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      disabled={!meetingId}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Anggota *</Label>
                    <Select
                      value={manualProfileId}
                      onValueChange={setManualProfileId}
                      disabled={!meetingId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih anggota..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-64">
                        {filteredMembers.map((m: any) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.full_name}
                            {m.divisions?.code ? ` (${m.divisions.code})` : ""}
                            {m.nim ? ` · ${m.nim}` : ""}
                          </SelectItem>
                        ))}
                        {filteredMembers.length === 0 && (
                          <div className="p-2 text-xs text-muted-foreground">
                            Anggota tidak ditemukan.
                          </div>
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Status Kehadiran *</Label>
                    <Select
                      value={manualStatus}
                      onValueChange={(v) => setManualStatus(v as "hadir" | "telat" | "izin" | "sakit")}
                      disabled={!meetingId}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MANUAL_STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="manual-note">Catatan (Opsional)</Label>
                  <Input
                    id="manual-note"
                    placeholder="Contoh: Lupa bawa ID card / Izin kuliah / Sakit demam"
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    disabled={!meetingId}
                  />
                </div>

                <Button type="submit" disabled={!meetingId || !manualProfileId || submittingManual}>
                  {submittingManual ? "Menyimpan..." : "Simpan Absensi Manual"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {last && (
        <Card
          className={`border-2 ${last.ok ? "border-success" : "border-destructive"} animate-in fade-in`}
        >
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-4">
              {last.ok ? (
                <CheckCircle2 className="h-12 w-12 text-success shrink-0" />
              ) : (
                <XCircle className="h-12 w-12 text-destructive shrink-0" />
              )}
              {last.avatar !== undefined && (
                <Avatar className="h-14 w-14">
                  <AvatarImage src={last.avatar ?? undefined} />
                  <AvatarFallback>{(last.name ?? "??").slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-lg font-semibold truncate">{last.name ?? last.message}</p>
                <p className="text-sm text-muted-foreground">
                  {last.ok
                    ? last.message
                    : last.name
                      ? last.message
                      : unregisteredCard
                        ? `UID kartu ${unregisteredCard} belum tertaut ke akun anggota mana pun.`
                        : "Kartu tidak terdaftar"}
                </p>
              </div>
              {last.ok && last.status && (
                <Badge className={`text-base ${getStatusBadgeClass(last.status)}`}>
                  {last.status.toUpperCase()}
                </Badge>
              )}
            </div>

            {!last.ok && unregisteredCard && isHr && activeTab === "rfid" && (
              <form
                onSubmit={handleQuickRegister}
                className="rounded-xl border bg-muted/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <CreditCard className="h-4 w-4 text-primary" />
                    <span>Daftarkan Kartu Kilat (UID: </span>
                    <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs border">
                      {unregisteredCard}
                    </code>
                    <span>)</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={closeQuickRegister}
                    disabled={registeringQuick}
                  >
                    Batal
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      className="pl-9 bg-background"
                      placeholder="Cari nama / NPM / divisi pemilik..."
                      value={quickSearch}
                      onChange={(e) => setQuickSearch(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <Select value={quickProfileId} onValueChange={setQuickProfileId}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Pilih pemilik kartu..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      {quickFilteredMembers.map((m: any) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.full_name}
                          {m.divisions?.code ? ` (${m.divisions.code})` : ""}
                          {m.id_kartu ? " · Sudah ada kartu" : " · Belum punya kartu"}
                        </SelectItem>
                      ))}
                      {quickFilteredMembers.length === 0 && (
                        <div className="p-2 text-xs text-muted-foreground">
                          Anggota tidak ditemukan.
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Sekali klik: kartu disimpan ke anggota terpilih dan langsung tercatat hadir/telat.
                  </p>
                  <Button type="submit" disabled={!quickProfileId || registeringQuick}>
                    {registeringQuick ? "Menyimpan..." : "Daftarkan & Langsung Absen"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
