-- 1. Perbarui register_card agar mendukung lepas kartu RFID (kosong/NULL)
CREATE OR REPLACE FUNCTION public.register_card(_profile_id uuid, _id_kartu text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _existing_owner uuid;
  _clean_kartu text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin');
  END IF;

  _clean_kartu := NULLIF(trim(COALESCE(_id_kartu, '')), '');

  IF _clean_kartu IS NULL THEN
    UPDATE public.profiles SET id_kartu = NULL WHERE id = _profile_id;
    RETURN jsonb_build_object('ok', true, 'cleared', true);
  END IF;

  SELECT id INTO _existing_owner
  FROM public.profiles
  WHERE id_kartu = _clean_kartu AND id <> _profile_id;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kartu sudah dipakai anggota lain');
  END IF;

  UPDATE public.profiles SET id_kartu = _clean_kartu WHERE id = _profile_id;
  RETURN jsonb_build_object('ok', true, 'cleared', false);
END;
$$;
GRANT EXECUTE ON FUNCTION public.register_card(uuid, text) TO authenticated;

-- 2. RPC untuk menghapus baris kehadiran yang salah input di Daftar Kehadiran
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

  IF public.has_role(auth.uid(), 'hr_admin') OR public.has_role(auth.uid(), 'kadiv') THEN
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

NOTIFY pgrst, 'reload schema';
