-- ============================================================================
-- Migrasi Perbaikan Operasional & Kesiapan Regenerasi Tanpa Coding
-- ============================================================================

-- 1. Perluas kpi_settings dengan identitas kabinet, periode, penanda tangan, dan mode kode daftar
ALTER TABLE public.kpi_settings
  ADD COLUMN IF NOT EXISTS cabinet_name text NOT NULL DEFAULT 'HMM FEB UNPAK',
  ADD COLUMN IF NOT EXISTS period_name text NOT NULL DEFAULT 'Periode Kepengurusan',
  ADD COLUMN IF NOT EXISTS signatory_label text NOT NULL DEFAULT 'Ketua Umum / HR Admin',
  ADD COLUMN IF NOT EXISTS require_registration_code boolean NOT NULL DEFAULT false;

GRANT SELECT ON public.kpi_settings TO anon;

DROP POLICY IF EXISTS "kpi_settings read anon" ON public.kpi_settings;
CREATE POLICY "kpi_settings read anon" ON public.kpi_settings
  FOR SELECT TO anon USING (true);

-- 2. Tabel rahasia organisasi (hanya diakses lewat SECURITY DEFINER RPC oleh HR Admin / Trigger)
CREATE TABLE IF NOT EXISTS public.org_secrets (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  registration_code text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.org_secrets FROM anon, authenticated;
GRANT ALL ON public.org_secrets TO service_role;
ALTER TABLE public.org_secrets ENABLE ROW LEVEL SECURITY;

INSERT INTO public.org_secrets (id, registration_code)
VALUES (1, '')
ON CONFLICT (id) DO NOTHING;

-- 3. Perbarui has_role & get_kadiv_division agar konsisten dengan profil & divisi RND/HR
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    LEFT JOIN public.profiles p ON p.id = _user_id
    LEFT JOIN public.divisions d ON d.id = COALESCE(ur.division_id, p.division_id)
    WHERE ur.user_id = _user_id AND (
      ur.role = _role
      OR (_role = 'hr_admin' AND ur.role = 'kadiv' AND d.code IN ('RND', 'HR'))
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.get_kadiv_division(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT division_id FROM public.user_roles WHERE user_id = _user_id AND role = 'kadiv' AND division_id IS NOT NULL LIMIT 1),
    (SELECT division_id FROM public.profiles WHERE id = _user_id)
  );
$$;

-- Backfill division_id di user_roles yang masih NULL dari profiles
UPDATE public.user_roles ur
SET division_id = p.division_id
FROM public.profiles p
WHERE ur.user_id = p.id
  AND ur.division_id IS NULL
  AND p.division_id IS NOT NULL;

-- Trigger sinkronisasi otomatis division_id saat profil dipindahkan divisinya
CREATE OR REPLACE FUNCTION public.sync_user_roles_division()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.division_id IS DISTINCT FROM OLD.division_id THEN
    UPDATE public.user_roles
    SET division_id = NEW.division_id
    WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_sync_division_to_roles ON public.profiles;
CREATE TRIGGER profiles_sync_division_to_roles
  AFTER UPDATE OF division_id ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_roles_division();

-- 4. Perbaiki trigger pendaftaran akun baru (handle_new_user)
-- Memastikan: status default selalu 'aktif', phone_number tersimpan, division_id ikut masuk ke user_roles,
-- user pertama aman tanpa error duplicate key, dan kode akses pendaftaran divalidasi jika diaktifkan.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_first boolean;
  _division uuid;
  _role text;
  _jabatan text;
  _div_code text;
  _require_code boolean := false;
  _expected_code text := '';
  _provided_code text := '';
BEGIN
  BEGIN
    _division := NULLIF(NEW.raw_user_meta_data->>'division_id', '')::uuid;
  EXCEPTION WHEN others THEN
    _division := NULL;
  END;

  _role := COALESCE(NULLIF(NEW.raw_user_meta_data->>'requested_role', ''), 'anggota');
  _jabatan := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'jabatan', '')), '');

  IF _division IS NOT NULL THEN
    SELECT code INTO _div_code FROM public.divisions WHERE id = _division;
  END IF;

  SELECT NOT EXISTS(SELECT 1 FROM public.user_roles) INTO is_first;

  IF NOT is_first THEN
    SELECT COALESCE(require_registration_code, false)
      INTO _require_code
      FROM public.kpi_settings WHERE id = 1;

    SELECT COALESCE(registration_code, '')
      INTO _expected_code
      FROM public.org_secrets WHERE id = 1;

    IF _require_code AND length(trim(_expected_code)) > 0 THEN
      _provided_code := trim(COALESCE(NEW.raw_user_meta_data->>'registration_code', ''));
      IF _provided_code <> trim(_expected_code) THEN
        RAISE EXCEPTION 'Kode akses pendaftaran salah atau tidak sesuai';
      END IF;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, nim, division_id, jabatan, status, phone_number)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'nim', '')), ''),
    _division,
    COALESCE(_jabatan, CASE WHEN _role = 'kadiv' THEN 'Kepala Divisi' ELSE 'Anggota' END),
    'aktif'::public.profile_status,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'phone_number', '')), '')
  );

  IF is_first THEN
    INSERT INTO public.user_roles (user_id, role, division_id)
    VALUES (NEW.id, 'hr_admin', _division)
    ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;

    IF _role IN ('kadiv', 'bph') THEN
      INSERT INTO public.user_roles (user_id, role, division_id)
      VALUES (NEW.id, _role::public.app_role, _division)
      ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;
    END IF;
  ELSE
    IF _role = 'bph' THEN
      INSERT INTO public.user_roles (user_id, role, division_id)
      VALUES (NEW.id, 'bph', _division)
      ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;
    ELSIF _role = 'kadiv' THEN
      INSERT INTO public.user_roles (user_id, role, division_id)
      VALUES (NEW.id, 'kadiv', _division)
      ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;

      IF _div_code IN ('RND', 'HR') THEN
        INSERT INTO public.user_roles (user_id, role, division_id)
        VALUES (NEW.id, 'hr_admin', _division)
        ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;
      END IF;
    ELSE
      -- Cegah pendaftaran publik meminta langsung 'hr_admin' tanpa ditunjuk HR Admin
      INSERT INTO public.user_roles (user_id, role, division_id)
      VALUES (NEW.id, 'anggota', _division)
      ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. Izin database untuk BPH agar selaras dengan tombol UI (Proker, Kepanitiaan, Rapat, Jobdesk)
DROP POLICY IF EXISTS "prokers bph manage" ON public.prokers;
CREATE POLICY "prokers bph manage" ON public.prokers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'bph'))
  WITH CHECK (public.has_role(auth.uid(), 'bph'));

DROP POLICY IF EXISTS "proker_assignments bph manage" ON public.proker_assignments;
CREATE POLICY "proker_assignments bph manage" ON public.proker_assignments
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'bph'))
  WITH CHECK (public.has_role(auth.uid(), 'bph'));

DROP POLICY IF EXISTS "meetings bph manage" ON public.meetings;
CREATE POLICY "meetings bph manage" ON public.meetings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'bph'))
  WITH CHECK (public.has_role(auth.uid(), 'bph'));

DROP POLICY IF EXISTS "jobdesks bph manage" ON public.jobdesks;
CREATE POLICY "jobdesks bph manage" ON public.jobdesks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'bph'))
  WITH CHECK (public.has_role(auth.uid(), 'bph'));

DROP POLICY IF EXISTS "attendance bph manage" ON public.attendance;
CREATE POLICY "attendance bph manage" ON public.attendance
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'bph'))
  WITH CHECK (public.has_role(auth.uid(), 'bph'));

-- 6. Pastikan menghapus Proker ikut menghapus rapat terkait (tidak terblokir FK & tidak jadi rapat umum)
ALTER TABLE public.meetings DROP CONSTRAINT IF EXISTS meetings_proker_id_fkey;
ALTER TABLE public.meetings
  ADD CONSTRAINT meetings_proker_id_fkey
  FOREIGN KEY (proker_id) REFERENCES public.prokers(id) ON DELETE CASCADE;

-- 7. Perbarui izin absensi agar BPH juga berwenang jika menjalankan absensi rapat/proker
CREATE OR REPLACE FUNCTION public.record_attendance(_meeting_id uuid, _id_kartu text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _profile public.profiles%ROWTYPE;
  _meeting public.meetings%ROWTYPE;
  _status public.attendance_status;
  _existing public.attendance%ROWTYPE;
  _meeting_ts timestamp;
  _is_authorized boolean := false;
BEGIN
  IF public.has_role(auth.uid(), 'hr_admin')
     OR public.has_role(auth.uid(), 'kadiv')
     OR public.has_role(auth.uid(), 'bph') THEN
    _is_authorized := true;
  END IF;

  SELECT * INTO _meeting FROM public.meetings WHERE id = _meeting_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Rapat tidak ditemukan');
  END IF;

  IF NOT _is_authorized AND _meeting.proker_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.proker_assignments
      WHERE proker_id = _meeting.proker_id
        AND profile_id = auth.uid()
        AND role_type IN ('ketua_pelaksana', 'sekretaris', 'bendahara')
    ) INTO _is_authorized;
  END IF;

  IF NOT _is_authorized THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tidak berwenang');
  END IF;

  SELECT * INTO _profile FROM public.profiles WHERE id_kartu = _id_kartu;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kartu tidak terdaftar');
  END IF;

  SELECT * INTO _existing FROM public.attendance WHERE meeting_id = _meeting_id AND profile_id = _profile.id;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'already', true, 'error', 'Sudah absen',
      'profile', jsonb_build_object('id', _profile.id, 'full_name', _profile.full_name, 'avatar_url', _profile.avatar_url));
  END IF;

  _meeting_ts := _meeting.meeting_date + _meeting.start_time;

  IF (now() AT TIME ZONE 'Asia/Jakarta') > (_meeting_ts + make_interval(mins => _meeting.grace_minutes)) THEN
    _status := 'telat';
  ELSE
    _status := 'hadir';
  END IF;

  INSERT INTO public.attendance (meeting_id, profile_id, status) VALUES (_meeting_id, _profile.id, _status);

  RETURN jsonb_build_object('ok', true, 'status', _status,
    'profile', jsonb_build_object('id', _profile.id, 'full_name', _profile.full_name, 'avatar_url', _profile.avatar_url, 'nim', _profile.nim));
END;
$$;
GRANT EXECUTE ON FUNCTION public.record_attendance(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_manual_attendance(
  _meeting_id uuid,
  _profile_id uuid,
  _status text,
  _note text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _profile public.profiles%ROWTYPE;
  _meeting public.meetings%ROWTYPE;
  _existing public.attendance%ROWTYPE;
  _is_authorized boolean := false;
  _was_existing boolean := false;
  _clean_note text;
BEGIN
  IF _status NOT IN ('hadir', 'telat', 'izin', 'sakit') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Status kehadiran tidak valid');
  END IF;

  IF public.has_role(auth.uid(), 'hr_admin')
     OR public.has_role(auth.uid(), 'kadiv')
     OR public.has_role(auth.uid(), 'bph') THEN
    _is_authorized := true;
  END IF;

  SELECT * INTO _meeting FROM public.meetings WHERE id = _meeting_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Rapat tidak ditemukan');
  END IF;

  IF NOT _is_authorized AND _meeting.proker_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.proker_assignments
      WHERE proker_id = _meeting.proker_id
        AND profile_id = auth.uid()
        AND role_type IN ('ketua_pelaksana', 'sekretaris', 'bendahara')
    ) INTO _is_authorized;
  END IF;

  IF NOT _is_authorized THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tidak berwenang mencatat absensi rapat ini');
  END IF;

  SELECT * INTO _profile FROM public.profiles WHERE id = _profile_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Anggota tidak ditemukan');
  END IF;

  SELECT * INTO _existing FROM public.attendance
    WHERE meeting_id = _meeting_id AND profile_id = _profile_id;
  _was_existing := FOUND;
  _clean_note := NULLIF(trim(COALESCE(_note, '')), '');

  INSERT INTO public.attendance (meeting_id, profile_id, status, note, tap_time)
  VALUES (_meeting_id, _profile_id, _status::public.attendance_status, _clean_note, now())
  ON CONFLICT (meeting_id, profile_id)
  DO UPDATE SET
    status = EXCLUDED.status,
    note = EXCLUDED.note,
    tap_time = now();

  RETURN jsonb_build_object(
    'ok', true,
    'status', _status,
    'updated', _was_existing,
    'profile', jsonb_build_object(
      'id', _profile.id,
      'full_name', _profile.full_name,
      'avatar_url', _profile.avatar_url,
      'nim', _profile.nim
    )
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.record_manual_attendance(uuid, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_attendance(_attendance_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _att public.attendance%ROWTYPE;
  _meeting public.meetings%ROWTYPE;
  _is_authorized boolean := false;
BEGIN
  SELECT * INTO _att FROM public.attendance WHERE id = _attendance_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Data kehadiran tidak ditemukan');
  END IF;

  IF public.has_role(auth.uid(), 'hr_admin')
     OR public.has_role(auth.uid(), 'kadiv')
     OR public.has_role(auth.uid(), 'bph') THEN
    _is_authorized := true;
  END IF;

  SELECT * INTO _meeting FROM public.meetings WHERE id = _att.meeting_id;
  IF NOT _is_authorized AND _meeting.proker_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.proker_assignments
      WHERE proker_id = _meeting.proker_id
        AND profile_id = auth.uid()
        AND role_type IN ('ketua_pelaksana', 'sekretaris', 'bendahara')
    ) INTO _is_authorized;
  END IF;

  IF NOT _is_authorized THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tidak berwenang menghapus data kehadiran ini');
  END IF;

  DELETE FROM public.attendance WHERE id = _attendance_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.delete_attendance(uuid) TO authenticated;

-- 8. Storage policy jobdesk-files: dukung admin edit milik anggota & panitia/koordinator unduh bukti
DROP POLICY IF EXISTS "jobdesk own insert" ON storage.objects;
CREATE POLICY "jobdesk own insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'jobdesk-files' AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'hr_admin')
      OR public.has_role(auth.uid(), 'bph')
      OR public.has_role(auth.uid(), 'kadiv')
    )
  );

DROP POLICY IF EXISTS "jobdesk staff read" ON storage.objects;
CREATE POLICY "jobdesk staff read" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'jobdesk-files' AND (
      public.has_role(auth.uid(), 'hr_admin')
      OR public.has_role(auth.uid(), 'bph')
      OR public.has_role(auth.uid(), 'kadiv')
      OR EXISTS (
        SELECT 1 FROM public.proker_assignments pa
        WHERE pa.profile_id = auth.uid()
          AND pa.role_type IN ('ketua_pelaksana', 'sekretaris', 'bendahara', 'koordinator')
      )
    )
  );

-- 9. Manajemen Divisi oleh HR Admin lewat website (tanpa SQL)
GRANT INSERT, UPDATE, DELETE ON public.divisions TO authenticated;

DROP POLICY IF EXISTS "divisions hr manage" ON public.divisions;
CREATE POLICY "divisions hr manage" ON public.divisions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'hr_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'hr_admin'));

CREATE OR REPLACE FUNCTION public.delete_division_safe(_division_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _member_count int := 0;
  _proker_count int := 0;
  _meeting_count int := 0;
  _job_count int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin yang dapat menghapus divisi');
  END IF;

  SELECT count(*) INTO _member_count FROM public.profiles WHERE division_id = _division_id;
  SELECT count(*) INTO _proker_count FROM public.prokers WHERE division_id = _division_id;
  SELECT count(*) INTO _meeting_count FROM public.meetings WHERE division_id = _division_id;
  SELECT count(*) INTO _job_count FROM public.jobdesks WHERE division_id = _division_id;

  IF (_member_count + _proker_count + _meeting_count + _job_count) > 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', format(
        'Divisi masih digunakan (%s anggota, %s proker, %s rapat, %s jobdesk). Pindahkan atau hapus datanya dulu.',
        _member_count, _proker_count, _meeting_count, _job_count
      )
    );
  END IF;

  UPDATE public.user_roles SET division_id = NULL WHERE division_id = _division_id;
  DELETE FROM public.divisions WHERE id = _division_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.delete_division_safe(uuid) TO authenticated;

-- 10. Proteksi & sinkronisasi ubah role anggota
CREATE OR REPLACE FUNCTION public.admin_update_member_role(
  _target_user_id uuid,
  _new_role public.app_role
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _division_id uuid;
  _div_code text;
  _other_hr_count int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin yang dapat mengubah role anggota');
  END IF;

  SELECT p.division_id, d.code
    INTO _division_id, _div_code
    FROM public.profiles p
    LEFT JOIN public.divisions d ON d.id = p.division_id
    WHERE p.id = _target_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Anggota tidak ditemukan');
  END IF;

  -- Cegah menurunkan/menghilangkan HR Admin terakhir agar kepengurusan tidak terkunci
  IF _new_role <> 'hr_admin' AND NOT (_new_role = 'kadiv' AND _div_code IN ('RND', 'HR')) THEN
    SELECT count(DISTINCT ur.user_id) INTO _other_hr_count
    FROM public.user_roles ur
    LEFT JOIN public.profiles p ON p.id = ur.user_id
    LEFT JOIN public.divisions d ON d.id = COALESCE(ur.division_id, p.division_id)
    WHERE ur.user_id <> _target_user_id
      AND (
        ur.role = 'hr_admin'
        OR (ur.role = 'kadiv' AND d.code IN ('RND', 'HR'))
      );

    IF _other_hr_count = 0 THEN
      RETURN jsonb_build_object(
        'ok', false,
        'error', 'Tidak dapat menurunkan HR Admin terakhir. Tetapkan HR Admin pengganti terlebih dahulu.'
      );
    END IF;
  END IF;

  DELETE FROM public.user_roles WHERE user_id = _target_user_id;

  INSERT INTO public.user_roles (user_id, role, division_id)
  VALUES (_target_user_id, _new_role, _division_id);

  IF _new_role = 'kadiv' AND _div_code IN ('RND', 'HR') THEN
    INSERT INTO public.user_roles (user_id, role, division_id)
    VALUES (_target_user_id, 'hr_admin', _division_id)
    ON CONFLICT (user_id, role) DO UPDATE SET division_id = EXCLUDED.division_id;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.admin_update_member_role(uuid, public.app_role) TO authenticated;

-- 11. RPC Pengaturan Organisasi, Kode Daftar, & Reset Periode dari UI
CREATE OR REPLACE FUNCTION public.get_admin_org_settings()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _kpi public.kpi_settings%ROWTYPE;
  _sec public.org_secrets%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin');
  END IF;

  SELECT * INTO _kpi FROM public.kpi_settings WHERE id = 1;
  SELECT * INTO _sec FROM public.org_secrets WHERE id = 1;

  RETURN jsonb_build_object(
    'ok', true,
    'attendance_weight', COALESCE(_kpi.attendance_weight, 0.5),
    'jobdesk_weight', COALESCE(_kpi.jobdesk_weight, 0.5),
    'cabinet_name', COALESCE(_kpi.cabinet_name, 'HMM FEB UNPAK'),
    'period_name', COALESCE(_kpi.period_name, 'Periode Kepengurusan'),
    'signatory_label', COALESCE(_kpi.signatory_label, 'Ketua Umum / HR Admin'),
    'require_registration_code', COALESCE(_kpi.require_registration_code, false),
    'registration_code', COALESCE(_sec.registration_code, '')
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_admin_org_settings() TO authenticated;

CREATE OR REPLACE FUNCTION public.update_org_settings(
  _cabinet_name text,
  _period_name text,
  _signatory_label text,
  _require_registration_code boolean,
  _registration_code text DEFAULT NULL,
  _attendance_weight numeric DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _att numeric;
  _clean_code text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin');
  END IF;

  _clean_code := trim(COALESCE(_registration_code, ''));
  IF _require_registration_code AND length(_clean_code) < 3 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kode akses pendaftaran minimal 3 karakter saat diaktifkan');
  END IF;

  IF _attendance_weight IS NOT NULL THEN
    _att := GREATEST(0, LEAST(1, _attendance_weight));
    UPDATE public.kpi_settings
    SET attendance_weight = _att,
        jobdesk_weight = 1 - _att,
        cabinet_name = COALESCE(NULLIF(trim(_cabinet_name), ''), 'HMM FEB UNPAK'),
        period_name = COALESCE(NULLIF(trim(_period_name), ''), 'Periode Kepengurusan'),
        signatory_label = COALESCE(NULLIF(trim(_signatory_label), ''), 'Ketua Umum / HR Admin'),
        require_registration_code = COALESCE(_require_registration_code, false),
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = 1;
  ELSE
    UPDATE public.kpi_settings
    SET cabinet_name = COALESCE(NULLIF(trim(_cabinet_name), ''), 'HMM FEB UNPAK'),
        period_name = COALESCE(NULLIF(trim(_period_name), ''), 'Periode Kepengurusan'),
        signatory_label = COALESCE(NULLIF(trim(_signatory_label), ''), 'Ketua Umum / HR Admin'),
        require_registration_code = COALESCE(_require_registration_code, false),
        updated_by = auth.uid(),
        updated_at = now()
    WHERE id = 1;
  END IF;

  IF _registration_code IS NOT NULL THEN
    INSERT INTO public.org_secrets (id, registration_code, updated_at)
    VALUES (1, _clean_code, now())
    ON CONFLICT (id) DO UPDATE
      SET registration_code = EXCLUDED.registration_code,
          updated_at = now();
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.update_org_settings(text, text, text, boolean, text, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.reset_period_data(
  _mode text,
  _new_period_name text DEFAULT NULL,
  _keep_current_admin boolean DEFAULT true
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth
AS $$
DECLARE
  _del_att int := 0;
  _del_meet int := 0;
  _del_job int := 0;
  _del_assign int := 0;
  _del_proker int := 0;
  _del_members int := 0;
  _auth_deleted int := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin yang dapat mereset data periode');
  END IF;

  IF _mode NOT IN ('activities_only', 'full_reset') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mode reset tidak valid');
  END IF;

  -- Bersihkan seluruh data operasional kegiatan & KPI
  DELETE FROM public.attendance;
  GET DIAGNOSTICS _del_att = ROW_COUNT;

  DELETE FROM public.jobdesks;
  GET DIAGNOSTICS _del_job = ROW_COUNT;

  DELETE FROM public.meetings;
  GET DIAGNOSTICS _del_meet = ROW_COUNT;

  DELETE FROM public.proker_assignments;
  GET DIAGNOSTICS _del_assign = ROW_COUNT;

  DELETE FROM public.prokers;
  GET DIAGNOSTICS _del_proker = ROW_COUNT;

  IF _mode = 'full_reset' THEN
    IF _keep_current_admin THEN
      BEGIN
        DELETE FROM auth.users WHERE id <> auth.uid();
        GET DIAGNOSTICS _auth_deleted = ROW_COUNT;
      EXCEPTION WHEN insufficient_privilege THEN
        _auth_deleted := 0;
      END;

      DELETE FROM public.user_roles WHERE user_id <> auth.uid();
      DELETE FROM public.profiles WHERE id <> auth.uid();
      GET DIAGNOSTICS _del_members = ROW_COUNT;
    ELSE
      BEGIN
        DELETE FROM auth.users;
        GET DIAGNOSTICS _auth_deleted = ROW_COUNT;
      EXCEPTION WHEN insufficient_privilege THEN
        _auth_deleted := 0;
      END;

      DELETE FROM public.user_roles;
      DELETE FROM public.profiles;
      GET DIAGNOSTICS _del_members = ROW_COUNT;
    END IF;
  END IF;

  IF NULLIF(trim(COALESCE(_new_period_name, '')), '') IS NOT NULL THEN
    UPDATE public.kpi_settings
    SET period_name = trim(_new_period_name),
        updated_by = CASE
          WHEN _mode = 'full_reset' AND NOT _keep_current_admin THEN NULL
          ELSE auth.uid()
        END,
        updated_at = now()
    WHERE id = 1;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'mode', _mode,
    'deleted_attendance', _del_att,
    'deleted_meetings', _del_meet,
    'deleted_jobdesks', _del_job,
    'deleted_prokers', _del_proker,
    'deleted_members', _del_members,
    'auth_deleted', _auth_deleted
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.reset_period_data(text, text, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
