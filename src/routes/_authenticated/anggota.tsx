import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { CreditCard, ScanLine, Search, Trash2, UserCheck, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/anggota")({
  component: AnggotaPage,
  head: () => ({ meta: [{ title: "Manajemen Anggota — HMM FEB UNPAK" }] }),
});

const ROLES = [
  { v: "anggota", l: "Anggota" },
  { v: "kadiv", l: "Kepala Divisi" },
  { v: "bph", l: "BPH" },
  { v: "hr_admin", l: "HR Admin" },
];

function AnggotaPage() {
  const { data: user } = useCurrentUser();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<string>("all");
  const [regTarget, setRegTarget] = useState<{
    id: string;
    name: string;
    currentCard?: string | null;
  } | null>(null);
  const isHR = user?.roles.includes("hr_admin");

  const { data: divisions } = useQuery({
    queryKey: ["divisions"],
    queryFn: async () => (await supabase.from("divisions").select("*").order("name")).data ?? [],
  });

  const { data: profiles, error: profilesError } = useQuery({
    queryKey: ["profiles-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*, divisions(name,code)")
        .order("full_name");
      if (error) throw error;
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (rolesError) throw rolesError;
      const userRolesMap = new Map<string, string[]>();
      (roles ?? []).forEach((r: any) => {
        if (!userRolesMap.has(r.user_id)) userRolesMap.set(r.user_id, []);
        userRolesMap.get(r.user_id)!.push(r.role);
      });
      return (data ?? []).map((p: any) => {
        const rList = userRolesMap.get(p.id) ?? [];
        let displayRole = "anggota";
        if (rList.includes("kadiv")) displayRole = "kadiv";
        else if (rList.includes("bph")) displayRole = "bph";
        else if (rList.includes("hr_admin")) displayRole = "hr_admin";
        return { ...p, role: displayRole, allRoles: rList };
      });
    },
  });

  const updateProfile = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: any }) => {
      const { error } = await supabase.from("profiles").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Data diperbarui");
      qc.invalidateQueries({ queryKey: ["profiles-list"] });
      qc.invalidateQueries({ queryKey: ["all-profiles"] });
      qc.invalidateQueries({ queryKey: ["orgStructure"] });
      qc.invalidateQueries({ queryKey: ["currentUser"] });
      qc.invalidateQueries({ queryKey: ["divRecap"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setRole = useMutation({
    mutationFn: async ({
      userId,
      role,
    }: {
      userId: string;
      role: "anggota" | "kadiv" | "bph" | "hr_admin";
    }) => {
      const { data, error } = await supabase.rpc("admin_update_member_role", {
        _target_user_id: userId,
        _new_role: role,
      });
      if (error) throw error;
      const res = data as { ok?: boolean; error?: string } | null;
      if (!res?.ok) throw new Error(res?.error || "Gagal memperbarui role anggota");
    },
    onSuccess: () => {
      toast.success("Role diperbarui");
      qc.invalidateQueries({ queryKey: ["profiles-list"] });
      qc.invalidateQueries({ queryKey: ["all-profiles"] });
      qc.invalidateQueries({ queryKey: ["orgStructure"] });
      qc.invalidateQueries({ queryKey: ["currentUser"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteProfile = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("delete_member_account", {
        _target_user_id: id,
      });
      if (error) throw error;
      const res = data as { ok?: boolean; error?: string; auth_deleted?: boolean } | null;
      if (!res?.ok) throw new Error(res?.error || "Gagal menghapus akun anggota");
      return res;
    },
    onSuccess: (res) => {
      toast.success(
        res?.auth_deleted
          ? "Akun anggota dan data terkait berhasil dihapus permanen"
          : "Profil anggota dihapus (akun auth tidak terhapus karena batas hak akses DB)",
      );
      qc.invalidateQueries({ queryKey: ["profiles-list"] });
      qc.invalidateQueries({ queryKey: ["all-profiles"] });
      qc.invalidateQueries({ queryKey: ["absensi-members-list"] });
      qc.invalidateQueries({ queryKey: ["divRecap"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const activateProfile = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("profiles").update({ status: "aktif" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Akun anggota berhasil diaktifkan!");
      qc.invalidateQueries({ queryKey: ["profiles-list"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = (profiles ?? []).filter((p: any) => {
    const matchDiv =
      divisionFilter === "all" ||
      (divisionFilter === "none" ? !p.division_id : p.division_id === divisionFilter);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q || p.full_name?.toLowerCase().includes(q) || p.nim?.includes(search.trim());
    return matchDiv && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Manajemen Anggota</h1>
          <p className="text-sm text-muted-foreground">
            Kelola profil, role, divisi, dan kartu RFID.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Cari nama atau NPM..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={divisionFilter} onValueChange={setDivisionFilter}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Semua Divisi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Divisi</SelectItem>
            <SelectItem value="none">Tanpa Divisi / Umum</SelectItem>
            {(divisions ?? []).map((d: any) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {profilesError && (
        <Card className="border-destructive">
          <CardContent className="p-4 text-sm text-destructive">
            Gagal memuat anggota: {(profilesError as any).message}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {filtered.map((p: any) => {
          const currentRole = p.role ?? "anggota";
          return (
            <Card key={p.id}>
              <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
                <div className="flex flex-1 items-center gap-3">
                  <Avatar>
                    <AvatarImage src={p.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {(p.full_name ?? "?").slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold">{p.full_name || "(tanpa nama)"}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.email} · {p.nim || "—"}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge variant="outline">{p.divisions?.code ?? "Belum ada divisi"}</Badge>
                      <Badge>{currentRole}</Badge>
                      {p.status === "pending" ? (
                        <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300">
                          Pending Verifikasi
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300">
                          Aktif
                        </Badge>
                      )}
                      {p.id_kartu && (
                        <Badge variant="secondary" className="gap-1">
                          <CreditCard className="h-3 w-3" /> {p.id_kartu}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                {isHR && (
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    {p.status === "pending" && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full md:w-auto text-emerald-600 border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                        onClick={() => activateProfile.mutate(p.id)}
                        disabled={activateProfile.isPending}
                      >
                        <UserCheck className="mr-1 h-4 w-4" /> Aktifkan Akun
                      </Button>
                    )}
                    <Input
                      placeholder="NPM"
                      defaultValue={p.nim ?? ""}
                      onBlur={(e) =>
                        e.target.value !== (p.nim ?? "") &&
                        updateProfile.mutate({ id: p.id, patch: { nim: e.target.value } })
                      }
                      className="w-[calc(50%-0.25rem)] md:w-32"
                    />
                    <Input
                      placeholder="Jabatan"
                      defaultValue={p.jabatan ?? ""}
                      onBlur={(e) =>
                        e.target.value !== (p.jabatan ?? "") &&
                        updateProfile.mutate({ id: p.id, patch: { jabatan: e.target.value } })
                      }
                      className="w-[calc(50%-0.25rem)] md:w-36"
                    />
                    <Select
                      value={p.division_id ?? ""}
                      onValueChange={(v) =>
                        updateProfile.mutate({ id: p.id, patch: { division_id: v } })
                      }
                    >
                      <SelectTrigger className="w-[calc(50%-0.25rem)] md:w-40">
                        <SelectValue placeholder="Divisi" />
                      </SelectTrigger>
                      <SelectContent>
                        {(divisions ?? []).map((d: any) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={currentRole}
                      onValueChange={(v) =>
                        setRole.mutate({
                          userId: p.id,
                          role: v as "anggota" | "kadiv" | "bph" | "hr_admin",
                        })
                      }
                    >
                      <SelectTrigger className="w-[calc(50%-0.25rem)] md:w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r.v} value={r.v}>
                            {r.l}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full md:w-auto"
                      onClick={() =>
                        setRegTarget({ id: p.id, name: p.full_name, currentCard: p.id_kartu })
                      }
                    >
                      <ScanLine className="mr-1 h-4 w-4" />{" "}
                      {p.id_kartu ? "Ganti Kartu RFID" : "Daftarkan Kartu RFID"}
                    </Button>
                    {p.id === user?.userId ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled
                        className="w-full md:w-auto opacity-50 cursor-not-allowed"
                        title="Tidak dapat menghapus akun sendiri"
                      >
                        <Trash2 className="mr-1 h-4 w-4" /> Hapus
                      </Button>
                    ) : (
                      <Button
                        variant="destructive"
                        size="sm"
                        className="w-full md:w-auto"
                        onClick={() => {
                          if (
                            confirm(
                              `PERINGATAN: Apakah Anda yakin ingin menghapus ${p.full_name || "anggota ini"}?\n\nTindakan ini akan menghapus akun dan semua catatan terkait secara permanen.`,
                            )
                          ) {
                            deleteProfile.mutate(p.id);
                          }
                        }}
                      >
                        <Trash2 className="mr-1 h-4 w-4" /> Hapus
                      </Button>
                    )}
                  </div>
                )}
                {!isHR && (
                  <p className="text-xs text-muted-foreground md:text-right">
                    Hanya HR Admin yang dapat mengubah data & mendaftarkan kartu.
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
        {filtered.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Belum ada anggota.
            </CardContent>
          </Card>
        )}
      </div>

      {regTarget && (
        <RegisterCardDialog
          target={regTarget}
          onClose={() => {
            setRegTarget(null);
            qc.invalidateQueries({ queryKey: ["profiles-list"] });
          }}
        />
      )}
    </div>
  );
}

function RegisterCardDialog({
  target,
  onClose,
}: {
  target: { id: string; name: string; currentCard?: string | null };
  onClose: () => void;
}) {
  const [value, setValue] = useState("");
  const [manual, setManual] = useState("");
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);

  async function save(kartu: string) {
    const clean = kartu.trim();
    if (!clean) {
      toast.error("Nomor kartu tidak boleh kosong");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.rpc("register_card", {
      _profile_id: target.id,
      _id_kartu: clean,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const r = data as any;
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success(`Kartu ${clean} terdaftar untuk ${target.name}`);
    onClose();
  }

  async function clearCard() {
    if (!confirm(`Lepas kartu RFID (${target.currentCard}) dari ${target.name}?`)) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("register_card", {
      _profile_id: target.id,
      _id_kartu: "",
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const r = data as any;
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success(`Kartu RFID milik ${target.name} berhasil dilepas`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Daftarkan Kartu RFID — {target.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {target.currentCard && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-xs">
              <span>
                Kartu aktif saat ini: <b className="font-mono">{target.currentCard}</b>
              </span>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-7 text-xs"
                disabled={saving}
                onClick={clearCard}
              >
                Lepas Kartu
              </Button>
            </div>
          )}
          <div>
            <Label>Tap kartu di reader</Label>
            <input
              ref={ref}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  save(value);
                }
              }}
              placeholder="Menunggu tap kartu..."
              className="mt-2 w-full rounded-xl border-2 border-dashed border-primary/40 bg-background px-6 py-6 text-center text-2xl font-mono tracking-widest focus:border-primary focus:outline-none"
            />
          </div>
          <div className="text-center text-xs text-muted-foreground">atau input manual</div>
          <div className="flex gap-2">
            <Input
              placeholder="Nomor kartu"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
            <Button onClick={() => save(manual)} disabled={!manual.trim() || saving}>
              Simpan
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
