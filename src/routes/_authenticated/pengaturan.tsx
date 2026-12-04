import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { DEFAULT_ORG_SETTINGS, useOrgSettings } from "@/hooks/use-org-settings";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  KeyRound,
  User,
  Sliders,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Camera,
  Building2,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  Download,
  AlertTriangle,
  Lock,
  Check,
  X,
  ImageIcon,
  Upload,
} from "lucide-react";
import { fetchAllKpiMap } from "@/lib/kpi-queries";
import { getKesimpulan, sanitizeStorageFilename } from "@/lib/kpi-utils";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "Pengaturan Akun & KPI — HMM FEB UNPAK" }] }),
});

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = [headers.join(",")]
    .concat(rows.map((r) => r.map((cell) => JSON.stringify(cell ?? "")).join(",")))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function SettingsPage() {
  const { data: user, refetch: refetchUser } = useCurrentUser();
  const qc = useQueryClient();
  const isHR = user?.roles.includes("hr_admin");

  // Profile Edit State
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Password Change State
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    if (user?.profile) {
      setFullName(user.profile.full_name ?? "");
      setPhoneNumber(user.profile.phone_number ?? "");
    }
  }, [user]);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (JPG, PNG, atau WebP)");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 2 MB");
      return;
    }

    setIsUploadingAvatar(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.userId}/avatar_${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true });

    if (upErr) {
      setIsUploadingAvatar(false);
      toast.error(upErr.message);
      return;
    }

    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ avatar_url: pub.publicUrl })
      .eq("id", user.userId);
    setIsUploadingAvatar(false);

    if (updErr) {
      toast.error(updErr.message);
      return;
    }

    toast.success("Foto profil berhasil diperbarui");
    await refetchUser();
    qc.invalidateQueries({ queryKey: ["profiles-list"] });
    qc.invalidateQueries({ queryKey: ["all-profiles"] });
  }

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Nama lengkap tidak boleh kosong");
      return;
    }
    setIsUpdatingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || null,
      })
      .eq("id", user!.userId);
    setIsUpdatingProfile(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Profil berhasil diperbarui");
    await refetchUser();
    qc.invalidateQueries({ queryKey: ["profiles-list"] });
    qc.invalidateQueries({ queryKey: ["all-profiles"] });
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Kata sandi baru minimal 6 karakter");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi tidak cocok");
      return;
    }

    setIsChangingPassword(true);
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setIsChangingPassword(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Kata sandi Anda berhasil diperbarui!");
    setNewPassword("");
    setConfirmPassword("");
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan & Profil</h1>
        <p className="text-sm text-muted-foreground">
          Kelola akun Anda, preferensi KPI, divisi, dan pergantian periode kepengurusan.
        </p>
      </div>

      <Tabs defaultValue="profil" className="w-full">
        <TabsList
          className={`grid w-full h-auto ${isHR ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1"}`}
        >
          <TabsTrigger value="profil" className="flex items-center gap-2 py-2">
            <User className="h-4 w-4" /> Profil & Sandi
          </TabsTrigger>
          {isHR && (
            <>
              <TabsTrigger value="kpi" className="flex items-center gap-2 py-2">
                <Sliders className="h-4 w-4" /> KPI & Organisasi
              </TabsTrigger>
              <TabsTrigger value="divisi" className="flex items-center gap-2 py-2">
                <Building2 className="h-4 w-4" /> Kelola Divisi
              </TabsTrigger>
              <TabsTrigger value="reset" className="flex items-center gap-2 py-2">
                <RotateCcw className="h-4 w-4" /> Ganti Periode
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="profil" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Informasi Akun
              </CardTitle>
              <CardDescription>
                Detail akun dan keanggotaan Anda di {user.division?.name || "organisasi"}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg bg-muted/40 p-4">
                  <div className="flex items-center gap-4 flex-1">
                    <Avatar className="h-16 w-16 border-2 border-primary/20">
                      <AvatarImage src={user.profile?.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                        {(user.profile?.full_name ?? "?").slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                      <p className="font-semibold text-base leading-tight">
                        {user.profile?.full_name || user.email}
                      </p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <Badge variant="secondary">
                          {user.division?.name || "BPH / Tanpa Divisi"}
                        </Badge>
                        <Badge variant="outline">{user.profile?.jabatan || "Pengurus"}</Badge>
                        <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white">
                          <CheckCircle2 className="mr-1 h-3 w-3" /> Aktif
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="gap-1.5"
                    >
                      {isUploadingAvatar ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                      {isUploadingAvatar ? "Mengunggah..." : "Ganti Foto"}
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="fullname">Nama Lengkap</Label>
                    <Input
                      id="fullname"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama lengkap Anda"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Nomor WhatsApp</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="Contoh: 08123456789"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nim">NPM / NIM</Label>
                    <Input
                      id="nim"
                      value={user.profile?.nim || "—"}
                      disabled
                      className="bg-muted cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Alamat Email</Label>
                    <Input
                      id="email"
                      value={user.email || "—"}
                      disabled
                      className="bg-muted cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="divisi">Divisi</Label>
                    <Input
                      id="divisi"
                      value={user.division?.name || "Badan Pengurus Harian (BPH)"}
                      disabled
                      className="bg-muted cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={isUpdatingProfile}>
                    {isUpdatingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Simpan Perubahan Profil
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Ganti Kata Sandi
              </CardTitle>
              <CardDescription>
                Perbarui kata sandi akun Anda secara langsung tanpa harus keluar.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">Kata Sandi Baru</Label>
                    <Input
                      id="new-password"
                      type="password"
                      placeholder="Minimal 6 karakter"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Konfirmasi Kata Sandi Baru</Label>
                    <Input
                      id="confirm-password"
                      type="password"
                      placeholder="Ketik ulang kata sandi baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={isChangingPassword || !newPassword || !confirmPassword}
                  >
                    {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Perbarui Kata Sandi
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {isHR && (
          <>
            <TabsContent value="kpi" className="mt-4">
              <KpiAndOrgTab userId={user.userId} />
            </TabsContent>
            <TabsContent value="divisi" className="mt-4">
              <DivisionsManagerTab />
            </TabsContent>
            <TabsContent value="reset" className="mt-4">
              <PeriodResetTab />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}

function KpiAndOrgTab({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const { data: publicSettings } = useOrgSettings();
  const [attendance, setAttendance] = useState(50);
  const [cabinetName, setCabinetName] = useState(DEFAULT_ORG_SETTINGS.cabinet_name);
  const [periodName, setPeriodName] = useState(DEFAULT_ORG_SETTINGS.period_name);
  const [signatoryLabel, setSignatoryLabel] = useState(DEFAULT_ORG_SETTINGS.signatory_label);
  const [requireCode, setRequireCode] = useState(false);
  const [regCode, setRegCode] = useState("");
  const [uploadingHero, setUploadingHero] = useState(false);
  const heroInputRef = useRef<HTMLInputElement>(null);

  const { data: adminSettings } = useQuery({
    queryKey: ["admin_org_settings"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_org_settings");
      if (error) return null;
      return data as Record<string, unknown> | null;
    },
  });

  useEffect(() => {
    const src = adminSettings?.ok ? adminSettings : publicSettings;
    if (!src) return;
    setAttendance(Math.round(Number(src.attendance_weight ?? 0.5) * 100));
    setCabinetName(String(src.cabinet_name || DEFAULT_ORG_SETTINGS.cabinet_name));
    setPeriodName(String(src.period_name || DEFAULT_ORG_SETTINGS.period_name));
    setSignatoryLabel(String(src.signatory_label || DEFAULT_ORG_SETTINGS.signatory_label));
    setRequireCode(Boolean(src.require_registration_code));
    if (typeof (src as Record<string, unknown>).registration_code === "string") {
      setRegCode(String((src as Record<string, unknown>).registration_code));
    }
  }, [adminSettings, publicSettings]);

  async function handleHeroImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar (JPG, PNG, atau WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 5 MB");
      return;
    }

    setUploadingHero(true);
    const path = `hero_${Date.now()}_${sanitizeStorageFilename(file.name)}`;
    const { error: upErr } = await supabase.storage
      .from("org-assets")
      .upload(path, file, { upsert: true });

    if (upErr) {
      setUploadingHero(false);
      toast.error(upErr.message);
      return;
    }

    const { data: pub } = supabase.storage.from("org-assets").getPublicUrl(path);
    const { error: updErr } = await supabase
      .from("kpi_settings")
      .update({
        hero_image_url: pub.publicUrl,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    setUploadingHero(false);

    if (updErr) {
      toast.error(updErr.message);
      return;
    }

    toast.success("Foto kepengurusan di halaman depan berhasil diperbarui");
    qc.invalidateQueries({ queryKey: ["public_org_settings"] });
    qc.invalidateQueries({ queryKey: ["kpi_settings"] });
  }

  async function handleResetHeroImage() {
    setUploadingHero(true);
    const { error } = await supabase
      .from("kpi_settings")
      .update({
        hero_image_url: null,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    setUploadingHero(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Foto kepengurusan dikembalikan ke foto bawaan");
    qc.invalidateQueries({ queryKey: ["public_org_settings"] });
    qc.invalidateQueries({ queryKey: ["kpi_settings"] });
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("update_org_settings", {
        _cabinet_name: cabinetName,
        _period_name: periodName,
        _signatory_label: signatoryLabel,
        _require_registration_code: requireCode,
        _registration_code: regCode,
        _attendance_weight: attendance / 100,
      });
      if (error) throw error;
      const res = data as { ok?: boolean; error?: string } | null;
      if (!res?.ok) throw new Error(res?.error || "Gagal menyimpan pengaturan");
    },
    onSuccess: () => {
      toast.success("Pengaturan organisasi & bobot KPI berhasil disimpan");
      qc.invalidateQueries({ queryKey: ["public_org_settings"] });
      qc.invalidateQueries({ queryKey: ["admin_org_settings"] });
      qc.invalidateQueries({ queryKey: ["kpi_settings"] });
      qc.invalidateQueries({ queryKey: ["kpi"] });
      qc.invalidateQueries({ queryKey: ["all-kpi"] });
      qc.invalidateQueries({ queryKey: ["divRecap"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Identitas Kabinet & Periode Aktif</CardTitle>
          <CardDescription>
            Ditampilkan di header aplikasi, halaman masuk, dan kop cetak laporan Rekap KPI.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cabinet-name">Nama Organisasi / Kabinet</Label>
              <Input
                id="cabinet-name"
                value={cabinetName}
                onChange={(e) => setCabinetName(e.target.value)}
                placeholder="Contoh: HMM FEB UNPAK — Kabinet Harmoni"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="period-name">Nama Periode Kepengurusan</Label>
              <Input
                id="period-name"
                value={periodName}
                onChange={(e) => setPeriodName(e.target.value)}
                placeholder="Contoh: Periode 2026/2027"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="signatory-label">Jabatan Penanda Tangan Laporan (Print PDF)</Label>
            <Input
              id="signatory-label"
              value={signatoryLabel}
              onChange={(e) => setSignatoryLabel(e.target.value)}
              placeholder="Contoh: Ketua Umum / Kepala Divisi HR"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-primary" /> Foto Kepengurusan (Halaman Depan)
          </CardTitle>
          <CardDescription>
            Unggah foto bersama kabinet baru untuk ditampilkan di halaman awal website tanpa perlu
            membuka codingan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="overflow-hidden rounded-xl border bg-muted/40 w-full sm:w-64 aspect-video shrink-0">
              <img
                src={publicSettings?.hero_image_url || "/hero-image.jpg"}
                alt="Preview Foto Kepengurusan"
                className="h-full w-full object-cover"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.src.endsWith("/hero-image.jpg")) {
                    img.src = "/hero-image.jpg";
                  }
                }}
              />
            </div>
            <div className="space-y-2.5 flex-1">
              <p className="text-xs text-muted-foreground">
                Gunakan foto lanskap beresolusi baik (JPG, PNG, atau WebP, maksimal 5 MB).
              </p>
              <input
                ref={heroInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleHeroImageChange}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingHero}
                  onClick={() => heroInputRef.current?.click()}
                  className="gap-1.5"
                >
                  {uploadingHero ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {uploadingHero ? "Mengunggah..." : "Ganti Foto Kepengurusan"}
                </Button>
                {publicSettings?.hero_image_url && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={uploadingHero}
                    onClick={handleResetHeroImage}
                  >
                    Kembalikan ke Default
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" /> Keamanan Pendaftaran Akun Baru
          </CardTitle>
          <CardDescription>
            Aktifkan kode akses agar hanya pengurus resmi yang mengetahui kodenya yang bisa
            mendaftar di halaman Daftar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5 pr-4">
              <Label className="text-sm font-medium">Wajibkan Kode Akses saat Daftar</Label>
              <p className="text-xs text-muted-foreground">
                Cocok diaktifkan di awal periode kepengurusan lalu bagikan kodenya ke grup pengurus.
              </p>
            </div>
            <Switch checked={requireCode} onCheckedChange={setRequireCode} />
          </div>

          {requireCode && (
            <div className="space-y-2">
              <Label htmlFor="reg-code">Kode Akses Pendaftaran</Label>
              <Input
                id="reg-code"
                value={regCode}
                onChange={(e) => setRegCode(e.target.value)}
                placeholder="Minimal 3 karakter, contoh: HMM2026"
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Bobot Perhitungan KPI Organisasi</CardTitle>
          <CardDescription>
            Atur perbandingan persentase antara kehadiran rapat dan penyelesaian jobdesk.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Bobot Kehadiran</Label>
              <span className="font-mono text-sm font-semibold text-primary">{attendance}%</span>
            </div>
            <Slider
              value={[attendance]}
              min={0}
              max={100}
              step={5}
              onValueChange={(v) => setAttendance(v[0])}
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Bobot Jobdesk</Label>
              <span className="font-mono text-sm font-semibold text-secondary-foreground">
                {100 - attendance}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${100 - attendance}%` }}
              />
            </div>
          </div>

          <div className="rounded-md bg-muted p-4 text-sm">
            <p className="font-medium mb-1">Formula Perhitungan:</p>
            <code className="text-xs text-muted-foreground block font-mono">
              Skor Akhir KPI = (Kehadiran% × {(attendance / 100).toFixed(2)}) + (Jobdesk% ×{" "}
              {((100 - attendance) / 100).toFixed(2)})
            </code>
          </div>

          <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            {saveMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {saveMut.isPending ? "Menyimpan..." : "Simpan Pengaturan Organisasi & KPI"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function DivisionsManagerTab() {
  const qc = useQueryClient();
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");

  const { data: divisions, isLoading } = useQuery({
    queryKey: ["divisions"],
    queryFn: async () => (await supabase.from("divisions").select("*").order("name")).data ?? [],
  });

  function invalidateDivisionQueries() {
    qc.invalidateQueries({ queryKey: ["divisions"] });
    qc.invalidateQueries({ queryKey: ["divisions-public"] });
    qc.invalidateQueries({ queryKey: ["orgStructure"] });
    qc.invalidateQueries({ queryKey: ["profiles-list"] });
    qc.invalidateQueries({ queryKey: ["all-profiles"] });
  }

  const addDivMut = useMutation({
    mutationFn: async () => {
      const cleanName = newName.trim();
      const cleanCode = newCode.trim().toUpperCase();
      if (!cleanName || !cleanCode) throw new Error("Nama dan kode divisi wajib diisi");
      const { error } = await supabase
        .from("divisions")
        .insert({ name: cleanName, code: cleanCode });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Divisi baru berhasil ditambahkan");
      setNewName("");
      setNewCode("");
      invalidateDivisionQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateDivMut = useMutation({
    mutationFn: async () => {
      if (!editingId) return;
      const cleanName = editName.trim();
      const cleanCode = editCode.trim().toUpperCase();
      if (!cleanName || !cleanCode) throw new Error("Nama dan kode divisi wajib diisi");
      const { error } = await supabase
        .from("divisions")
        .update({ name: cleanName, code: cleanCode })
        .eq("id", editingId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Divisi berhasil diperbarui");
      setEditingId(null);
      invalidateDivisionQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteDivMut = useMutation({
    mutationFn: async (divisionId: string) => {
      const { data, error } = await supabase.rpc("delete_division_safe", {
        _division_id: divisionId,
      });
      if (error) throw error;
      const res = data as { ok?: boolean; error?: string } | null;
      if (!res?.ok) throw new Error(res?.error || "Gagal menghapus divisi");
    },
    onSuccess: () => {
      toast.success("Divisi berhasil dihapus");
      invalidateDivisionQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Tambah Divisi Baru</CardTitle>
          <CardDescription>
            Tambahkan atau sesuaikan struktur divisi untuk kepengurusan periode berjalan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addDivMut.mutate();
            }}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="div-name">Nama Divisi</Label>
              <Input
                id="div-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Public Relations"
              />
            </div>
            <div className="w-full sm:w-40 space-y-1.5">
              <Label htmlFor="div-code">Kode Singkat</Label>
              <Input
                id="div-code"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Contoh: PR"
              />
            </div>
            <Button type="submit" disabled={addDivMut.isPending} className="gap-1.5">
              <Plus className="h-4 w-4" />
              {addDivMut.isPending ? "Menambah..." : "Tambah"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Daftar Divisi Aktif ({divisions?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Memuat daftar divisi...</p>
          ) : (
            <div className="grid gap-2.5">
              {(divisions ?? []).map((d: any) => {
                const isEditing = editingId === d.id;
                return (
                  <div
                    key={d.id}
                    className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Nama divisi"
                          className="flex-1"
                        />
                        <Input
                          value={editCode}
                          onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                          placeholder="Kode"
                          className="sm:w-32"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <Badge variant="outline" className="font-mono">
                          {d.code}
                        </Badge>
                        <span className="font-medium text-sm">{d.name}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      {isEditing ? (
                        <>
                          <Button
                            size="sm"
                            variant="default"
                            disabled={updateDivMut.isPending}
                            onClick={() => updateDivMut.mutate()}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Edit divisi"
                            onClick={() => {
                              setEditingId(d.id);
                              setEditName(d.name);
                              setEditCode(d.code);
                            }}
                          >
                            <Pencil className="h-4 w-4 text-muted-foreground hover:text-primary" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Hapus divisi"
                            disabled={deleteDivMut.isPending}
                            onClick={() => {
                              if (confirm(`Hapus divisi "${d.name}" (${d.code})?`)) {
                                deleteDivMut.mutate(d.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PeriodResetTab() {
  const qc = useQueryClient();
  const router = useRouter();
  const [mode, setMode] = useState<"activities_only" | "full_reset">("activities_only");
  const [newPeriodName, setNewPeriodName] = useState("");
  const [keepCurrentAdmin, setKeepCurrentAdmin] = useState(true);
  const [confirmText, setConfirmText] = useState("");
  const [backingUp, setBackingUp] = useState(false);

  async function handleBackupKpi() {
    setBackingUp(true);
    try {
      const { data: profiles, error } = await supabase
        .from("profiles")
        .select("*, divisions(name, code)")
        .order("full_name");
      if (error) throw error;
      const list = profiles ?? [];
      const { map } = await fetchAllKpiMap(list.map((p: any) => p.id));
      const rows = list.map((p: any, idx: number) => {
        const k = map[p.id] ?? {};
        return [
          idx + 1,
          p.full_name || "",
          p.nim || "",
          p.email || "",
          p.phone_number || "",
          p.divisions?.name || "BPH",
          p.jabatan || "",
          k.attended ?? 0,
          k.total_meetings ?? 0,
          k.attendance_pct ?? 0,
          k.approved_jobs ?? 0,
          k.total_jobs ?? 0,
          k.jobdesk_pct ?? 0,
          k.kpi_score ?? 0,
          getKesimpulan(Number(k.kpi_score ?? 0)).label,
        ];
      });
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadCsvFile(
        `backup-kpi-periode-${dateTag}.csv`,
        [
          "No",
          "Nama",
          "NPM",
          "Email",
          "No_WA",
          "Divisi",
          "Jabatan",
          "Jumlah_Hadir",
          "Total_Rapat",
          "Kehadiran%",
          "Jobdesk_Selesai",
          "Total_Jobdesk",
          "Jobdesk%",
          "Skor_KPI",
          "Kesimpulan",
        ],
        rows,
      );
      toast.success("Backup data KPI & anggota berhasil diunduh");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengunduh backup");
    } finally {
      setBackingUp(false);
    }
  }

  const resetMut = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("reset_period_data", {
        _mode: mode,
        _new_period_name: newPeriodName.trim() || null,
        _keep_current_admin: mode === "full_reset" ? keepCurrentAdmin : true,
      });
      if (error) throw error;
      const res = data as Record<string, unknown> | null;
      if (!res?.ok) throw new Error(String(res?.error || "Gagal mereset data periode"));
      return res;
    },
    onSuccess: async (res) => {
      toast.success(
        `Reset selesai: ${res.deleted_attendance ?? 0} absensi, ${res.deleted_meetings ?? 0} rapat, ${res.deleted_jobdesks ?? 0} jobdesk, ${res.deleted_prokers ?? 0} proker dihapus.`,
      );
      setConfirmText("");
      qc.clear();

      if (mode === "full_reset" && !keepCurrentAdmin) {
        await supabase.auth.signOut();
        router.navigate({ to: "/auth", replace: true });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Langkah 1: Simpan Arsip Periode Sebelumnya</CardTitle>
          <CardDescription>
            Unduh rekapitulasi nilai KPI & daftar anggota dalam format Excel/CSV sebelum data
            dibersihkan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={handleBackupKpi} disabled={backingUp} className="gap-2">
            <Download className="h-4 w-4" />
            {backingUp ? "Menyiapkan Backup..." : "Download Backup KPI & Anggota (CSV)"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" /> Langkah 2: Reset Data Periode Baru
          </CardTitle>
          <CardDescription>
            Tindakan ini menghapus data periode lama secara permanen agar pengurus baru memulai
            dengan catatan KPI 0.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode("activities_only")}
              className={`rounded-lg border p-4 text-left transition ${
                mode === "activities_only"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "hover:bg-muted/40"
              }`}
            >
              <p className="font-semibold text-sm">1. Reset Kegiatan & KPI Saja</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Menghapus seluruh rapat, absensi, jobdesk, program kerja, dan kepanitiaan. Akun
                pengguna dan daftar divisi tetap dipertahankan.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode("full_reset")}
              className={`rounded-lg border p-4 text-left transition ${
                mode === "full_reset"
                  ? "border-destructive bg-destructive/5 ring-1 ring-destructive"
                  : "hover:bg-muted/40"
              }`}
            >
              <p className="font-semibold text-sm text-destructive">
                2. Reset Total Ganti Angkatan
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Menghapus seluruh data kegiatan/KPI sekaligus menghapus akun pengurus lama agar
                pengurus baru mendaftar ulang.
              </p>
            </button>
          </div>

          {mode === "full_reset" && (
            <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3.5">
              <Checkbox
                id="keep-admin"
                checked={keepCurrentAdmin}
                onCheckedChange={(v) => setKeepCurrentAdmin(Boolean(v))}
              />
              <div className="space-y-1">
                <Label htmlFor="keep-admin" className="text-sm font-medium cursor-pointer">
                  Pertahankan akun admin saya yang sedang login
                </Label>
                <p className="text-xs text-muted-foreground">
                  Disarankan aktif agar Anda tetap bisa mengawasi masa transisi dan menunjuk HR Admin
                  baru di menu Anggota, lalu hapus akun Anda nanti. Jika dimatikan, akun pertama
                  yang mendaftar setelah reset otomatis menjadi HR Admin.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="new-period">Nama Periode Baru (Opsional)</Label>
            <Input
              id="new-period"
              value={newPeriodName}
              onChange={(e) => setNewPeriodName(e.target.value)}
              placeholder="Contoh: Periode 2026/2027"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-reset">
              Ketik <code className="rounded bg-muted px-1.5 py-0.5 font-mono">RESET PERIODE</code>{" "}
              untuk konfirmasi
            </Label>
            <Input
              id="confirm-reset"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="RESET PERIODE"
            />
          </div>

          <Button
            variant="destructive"
            disabled={confirmText.trim() !== "RESET PERIODE" || resetMut.isPending}
            onClick={() => resetMut.mutate()}
          >
            {resetMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {resetMut.isPending ? "Mereset Data..." : "Jalankan Reset Periode"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
