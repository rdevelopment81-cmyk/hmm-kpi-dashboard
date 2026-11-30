-- 1. Tambahkan status 'izin' dan 'sakit' ke enum attendance_status
ALTER TYPE public.attendance_status ADD VALUE IF NOT EXISTS 'izin';
ALTER TYPE public.attendance_status ADD VALUE IF NOT EXISTS 'sakit';

-- 2. Tambahkan kolom catatan opsional pada tabel attendance
ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS note text;

-- 3. Perbarui calculate_kpi: hanya 'hadir' dan 'telat' yang dihitung hadir
-- ('izin' dan 'sakit' tercatat di tabel attendance tetapi bernilai 0 pada persentase kehadiran)
CREATE OR REPLACE FUNCTION public.calculate_kpi(_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _div uuid;
  _total_meetings int := 0;
  _attended int := 0;
  _total_jobs int := 0;
  _approved int := 0;
  _att_pct numeric := 0;
  _job_pct numeric := 0;
  _w_att numeric := 0.5;
  _w_job numeric := 0.5;
BEGIN
  SELECT division_id INTO _div FROM public.profiles WHERE id = _profile_id;

  SELECT COALESCE(attendance_weight, 0.5), COALESCE(jobdesk_weight, 0.5)
    INTO _w_att, _w_job
    FROM public.kpi_settings WHERE id = 1;

  IF _w_att IS NULL THEN _w_att := 0.5; END IF;
  IF _w_job IS NULL THEN _w_job := 0.5; END IF;

  -- Total rapat yang relevan (Umum, Divisi sendiri, atau Proker tempat user menjadi panitia)
  SELECT count(*) INTO _total_meetings FROM public.meetings m
    WHERE m.division_id IS NULL
       OR m.division_id = _div
       OR m.proker_id IN (
            SELECT proker_id FROM public.proker_assignments WHERE profile_id = _profile_id
       );

  -- Kehadiran aktual: hanya 'hadir' dan 'telat' yang dihitung
  SELECT count(*) INTO _attended FROM public.attendance
    WHERE profile_id = _profile_id
      AND status::text IN ('hadir', 'telat');

  IF _total_meetings > 0 THEN
    _att_pct := LEAST((_attended::numeric / _total_meetings) * 100.0, 100.0);
  END IF;

  SELECT count(*) INTO _total_jobs FROM public.jobdesks WHERE profile_id = _profile_id;
  SELECT count(*) INTO _approved FROM public.jobdesks WHERE profile_id = _profile_id AND status = 'disetujui';

  IF _total_jobs > 0 THEN
    _job_pct := LEAST((_approved::numeric / _total_jobs) * 100.0, 100.0);
  END IF;

  RETURN jsonb_build_object(
    'attendance_pct', round(_att_pct, 2),
    'jobdesk_pct', round(_job_pct, 2),
    'total_meetings', _total_meetings,
    'attended', _attended,
    'total_jobs', _total_jobs,
    'approved_jobs', _approved,
    'kpi_score', round((_att_pct * _w_att) + (_job_pct * _w_job), 2)
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.calculate_kpi(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_kpi(uuid) TO anon;

-- 4. RPC Absensi Manual (untuk anggota lupa kartu / belum punya kartu / izin / sakit)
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

  IF public.has_role(auth.uid(), 'hr_admin') OR public.has_role(auth.uid(), 'kadiv') THEN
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

-- 5. Bucket & policy untuk upload foto profil ('avatars')
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "avatars public read" ON storage.objects;
CREATE POLICY "avatars public read" ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars own insert" ON storage.objects;
CREATE POLICY "avatars own insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "avatars own update" ON storage.objects;
CREATE POLICY "avatars own update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "avatars own delete" ON storage.objects;
CREATE POLICY "avatars own delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

NOTIFY pgrst, 'reload schema';
