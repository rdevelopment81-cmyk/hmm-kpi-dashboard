-- RPC untuk menghapus akun anggota secara penuh (termasuk auth.users) oleh HR Admin
CREATE OR REPLACE FUNCTION public.delete_member_account(_target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  _auth_deleted boolean := false;
BEGIN
  IF NOT public.has_role(auth.uid(), 'hr_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hanya HR Admin yang dapat menghapus akun anggota');
  END IF;

  IF _target_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ID anggota tidak valid');
  END IF;

  IF _target_user_id = auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tidak dapat menghapus akun sendiri');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _target_user_id)
     AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _target_user_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Akun anggota tidak ditemukan');
  END IF;

  BEGIN
    DELETE FROM auth.users WHERE id = _target_user_id;
    _auth_deleted := FOUND;
  EXCEPTION WHEN insufficient_privilege THEN
    _auth_deleted := false;
  END;

  -- Pastikan profil & role terhapus meski auth.users tidak terhapus karena batasan privilege
  DELETE FROM public.user_roles WHERE user_id = _target_user_id;
  DELETE FROM public.profiles WHERE id = _target_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'auth_deleted', _auth_deleted
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_member_account(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
