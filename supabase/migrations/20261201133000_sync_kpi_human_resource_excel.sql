-- ====================================================================
-- SINKRONISASI DATA KPI TERBARU DARI: KPI Human Resource.xlsx
-- Menambahkan Rapat 3 P3DK, Absensi P3DK (Rapat 1-3),
-- Jobdesk Panitia P3DK, serta koreksi absensi L&E/MFT/MSW/MRD/MASTRO.
-- Aman dijalankan berulang (idempotent) dan tidak menimpa rapat/file baru.
-- ====================================================================

-- 1. Pastikan Proker P3DK berstatus 'selesai'
INSERT INTO public.prokers (id, name, description, status, division_id)
VALUES ('66666666-6666-4666-a666-666666666666', 'P3DK', 'Program kerja Pelatihan dan Pengembangan (P3DK) 2026', 'selesai', NULL)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  status = 'selesai';

-- 2. Pastikan Rapat 1, Rapat 2, dan Rapat 3 P3DK terdaftar
INSERT INTO public.meetings (id, proker_id, title, meeting_date, meeting_type, start_time, grace_minutes, division_id)
VALUES
  ('66666666-6666-4666-b666-000000000001', '66666666-6666-4666-a666-666666666666', 'Rapat 1 P3DK', '2026-10-12', 'rapat_1', '13:00', 15, NULL),
  ('66666666-6666-4666-b666-000000000002', '66666666-6666-4666-a666-666666666666', 'Rapat 2 P3DK', '2026-10-30', 'rapat_2', '13:00', 15, NULL),
  ('66666666-6666-4666-b666-000000000003', '66666666-6666-4666-a666-666666666666', 'Rapat 3 P3DK', '2026-11-15', 'rapat_3', '13:00', 15, NULL)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  meeting_date = EXCLUDED.meeting_date,
  meeting_type = EXCLUDED.meeting_type;

-- 3. Sinkronisasi kepanitiaan P3DK, absensi 17 rapat Excel, dan Jobdesk P3DK
DO $$
DECLARE
  _meeting_ids uuid[] := ARRAY[
    '11111111-1111-4111-b111-000000000001'::uuid,
    '11111111-1111-4111-b111-000000000002'::uuid,
    '22222222-2222-4222-b222-000000000001'::uuid,
    '22222222-2222-4222-b222-000000000002'::uuid,
    '22222222-2222-4222-b222-000000000003'::uuid,
    '33333333-3333-4333-b333-000000000001'::uuid,
    '33333333-3333-4333-b333-000000000002'::uuid,
    '33333333-3333-4333-b333-000000000003'::uuid,
    '44444444-4444-4444-b444-000000000001'::uuid,
    '44444444-4444-4444-b444-000000000002'::uuid,
    '44444444-4444-4444-b444-000000000003'::uuid,
    '55555555-5555-4555-b555-000000000001'::uuid,
    '55555555-5555-4555-b555-000000000002'::uuid,
    '55555555-5555-4555-b555-000000000003'::uuid,
    '66666666-6666-4666-b666-000000000001'::uuid,
    '66666666-6666-4666-b666-000000000002'::uuid,
    '66666666-6666-4666-b666-000000000003'::uuid
  ];
  _tap_times timestamptz[] := ARRAY[
    '2026-02-13 13:00:00+07'::timestamptz,
    '2026-02-21 13:00:00+07'::timestamptz,
    '2026-04-09 13:00:00+07'::timestamptz,
    '2026-05-05 13:00:00+07'::timestamptz,
    '2026-05-12 13:00:00+07'::timestamptz,
    '2026-05-29 13:00:00+07'::timestamptz,
    '2026-08-14 13:00:00+07'::timestamptz,
    '2026-08-28 13:00:00+07'::timestamptz,
    '2026-08-19 13:00:00+07'::timestamptz,
    '2026-09-03 13:00:00+07'::timestamptz,
    '2026-09-23 13:00:00+07'::timestamptz,
    '2026-08-26 13:00:00+07'::timestamptz,
    '2026-09-16 13:00:00+07'::timestamptz,
    '2026-10-02 13:00:00+07'::timestamptz,
    '2026-10-12 13:00:00+07'::timestamptz,
    '2026-10-30 13:00:00+07'::timestamptz,
    '2026-11-15 13:00:00+07'::timestamptz
  ];
  _p3dk_id uuid := '66666666-6666-4666-a666-666666666666';
  _rec record;
  _pid uuid;
  _div_id uuid;
  _i int;
BEGIN
  FOR _rec IN
    SELECT * FROM (VALUES
      ('Antoni Reynara', '021124013', 'antonireynara', ARRAY[1,1,1,0,1,1,0,1,1,1,0,1,1,1,1,1,0], NULL::numeric),
      ('Nur Intan Fitriani', '021124081', 'nurintanfitriani', ARRAY[1,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1], NULL::numeric),
      ('Rayna Putri Aulia', '021124292', 'raynaputriaulia', ARRAY[1,1,0,0,1,1,0,1,1,0,1,1,1,1,1,1,0], NULL::numeric),
      ('Chrisanty Aurelia Zefanya Simanjuntak', '021124273', 'chrisantyaureliazefanyasimanjuntak', ARRAY[1,0,0,1,0,1,0,1,0,1,1,1,1,1,1,1,0], NULL::numeric),
      ('Siti Rahayu', '021124020', 'sitirahayu', ARRAY[0,1,1,1,1,1,0,0,1,1,1,1,0,0,1,1,0], NULL::numeric),
      ('Lisye Herlina Sagita', '021124407', 'lisyeherlinasagita', ARRAY[0,0,1,1,0,0,0,1,0,1,1,1,1,1,1,1,0], NULL::numeric),
      ('Anggi Pratama', '021124440', 'anggipratama', ARRAY[1,1,1,0,1,1,0,0,1,0,1,1,1,1,1,0,1], 80.0::numeric),
      ('Novyanti Siti Safarina', '021124198', 'novyantisitisafarina', ARRAY[1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1], 100.0::numeric),
      ('Tashifa Alina Khesia', '021125048', 'tashifaalinakhesia', ARRAY[0,1,1,0,0,1,1,0,0,0,1,0,1,1,1,1,1], 100.0::numeric),
      ('Muhammad Alzikri', '021125062', 'muhammadalzikri', ARRAY[1,1,1,1,1,0,1,1,1,1,1,1,1,1,1,1,1], 100.0::numeric),
      ('Rasyad Nauval Wardan', '021124154', 'rasyadnauvalwardan', ARRAY[1,0,1,1,1,0,0,0,1,1,0,1,0,1,1,1,0], 80.0::numeric),
      ('Riski Fauziah', '021124315', 'riskifauziah', ARRAY[0,1,1,1,1,0,0,0,0,1,0,0,0,0,0,0,0], 0.0::numeric),
      ('Ruiara Tambun Saribu', '021124362', 'ruiaratambunsaribu', ARRAY[0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0], 25.0::numeric),
      ('Siti Nurhaliza', '021124315', 'sitinurhaliza', ARRAY[0,1,0,1,1,1,1,1,0,1,1,1,1,0,1,1,1], 100.0::numeric),
      ('Ramadani Putri Lestari', '021124179', 'ramadaniputrilestari', ARRAY[0,1,1,0,1,1,0,1,0,1,1,1,1,1,1,0,1], 100.0::numeric),
      ('Nazwa Aliya Putri Juarsa', '021124326', 'nazwaaliyaputrijuarsa', ARRAY[0,1,1,0,1,1,1,1,1,0,0,1,1,1,1,0,1], 100.0::numeric),
      ('Rayyan Baruna Rahmat', '021125079', 'rayyanbarunarahmat', ARRAY[1,1,0,1,0,1,1,1,1,1,0,1,1,1,1,1,1], 100.0::numeric),
      ('Dealove Sarah Keren Karisoh', '021125126', 'dealovesarahkerenkarisoh', ARRAY[0,0,0,1,0,1,1,1,0,0,0,0,1,0,1,0,1], 60.0::numeric),
      ('Muhamad Padly Juliandy', '021124024', 'muhamadpadlyjuliandy', ARRAY[1,1,1,1,1,1,0,1,0,1,1,1,0,1,1,0,1], 100.0::numeric),
      ('Nadia Putri Wulandari', '021124339', 'nadiaputriwulandari', ARRAY[0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 70.0::numeric),
      ('Siti Sansan Zahra Julia Amin', '021125047', 'sitisansanzahrajuliaamin', ARRAY[0,1,1,1,1,1,0,0,0,1,1,1,1,1,1,1,1], 100.0::numeric),
      ('Amelia Putri Nur Insani', '021125052', 'ameliaputrinurinsani', ARRAY[1,1,1,1,1,1,1,0,0,1,1,1,1,1,1,1,1], 90.0::numeric),
      ('Fradyardianz Liu', '021125143', 'fradyardianzliu', ARRAY[1,0,1,1,1,1,0,1,0,1,0,1,1,0,1,0,0], 70.0::numeric),
      ('Siti Wulan Sofyanti', '021125166', 'sitiwulansofyanti', ARRAY[0,1,1,1,1,1,0,0,0,1,1,1,1,0,1,0,1], 100.0::numeric),
      ('Muhamad Reza Ramadhani Piliang', '021124296', 'muhamadrezaramadhanipiliang', ARRAY[1,1,1,1,1,1,1,1,0,1,1,1,0,1,1,1,1], 100.0::numeric),
      ('Septia Dwi Cahyaning Tias', '021124034', 'septiadwicahyaningtias', ARRAY[0,1,1,1,1,0,0,0,0,0,0,0,0,0,1,1,1], 100.0::numeric),
      ('Febi Rahmawati', '021124249', 'febirahmawati', ARRAY[1,1,1,0,0,1,0,1,1,1,1,1,1,0,1,1,1], 100.0::numeric),
      ('Hayatin Nupus', '021124298', 'hayatinnupus', ARRAY[1,1,1,1,0,0,0,0,0,0,0,0,0,1,0,0,0], 0.0::numeric),
      ('Muhamad Fahri Rijal', '021125065', 'muhamadfahririjal', ARRAY[1,1,0,1,1,1,1,1,0,1,1,1,1,1,1,1,1], 100.0::numeric),
      ('Nazwa Amelia Putri', '021125134', 'nazwaameliaputri', ARRAY[1,1,0,1,0,1,1,1,1,1,0,1,1,1,1,1,1], 100.0::numeric),
      ('Refanya Salsafaratu Ryan', '021125156', 'refanyasalsafaraturyan', ARRAY[0,1,1,1,1,1,0,0,0,1,0,1,1,0,1,1,1], 100.0::numeric),
      ('Hivni Cantika', '021124414', 'hivnicantika', ARRAY[1,1,1,1,1,1,1,0,1,1,1,1,1,1,1,1,1], 100.0::numeric),
      ('Resman Barus', '021124409', 'resmanbarus', ARRAY[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 0.0::numeric),
      ('Yuliana Musfinarwati', '021124311', 'yulianamusfinarwati', ARRAY[1,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0], 0.0::numeric),
      ('Nouval Haddad Pahlawi', '021124415', 'nouvalhaddadpahlawi', ARRAY[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 40.0::numeric),
      ('Muhammad Ridjki Arya Maulana', '021124416', 'muhammadridjkiaryamaulana', ARRAY[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 10.0::numeric),
      ('Armanda Rafli', '021125073', 'armandarafli', ARRAY[0,0,1,1,1,0,0,0,0,1,1,1,1,1,1,1,1], 100.0::numeric),
      ('Brian Alonso Tambunan', '021124200', 'brianalonsotambunan', ARRAY[1,0,0,1,1,0,0,0,1,1,1,1,1,1,1,0,0], 60.0::numeric),
      ('Indri Aura Arvani', '021124293', 'indriauraarvani', ARRAY[1,1,0,1,1,1,0,1,1,1,1,0,1,1,1,0,1], 100.0::numeric),
      ('Aldi Fauzi', '021124307', 'aldifauzi', ARRAY[0,0,0,1,0,0,0,0,1,1,1,0,0,1,0,0,0], 60.0::numeric),
      ('Alika Siti Zahra', '021125193', 'alikasitizahra', ARRAY[1,1,1,1,1,1,1,0,1,1,1,0,1,0,1,0,1], 100.0::numeric),
      ('Muhammad Azis Alfarizi', '021124434', 'muhammadazisalfarizi', ARRAY[1,1,0,1,1,1,1,0,1,0,1,1,1,1,1,1,1], 80.0::numeric),
      ('Nurrahman Steven Glen', '021124299', 'nurrahmanstevenglen', ARRAY[1,1,1,0,0,0,0,0,0,1,0,1,0,0,1,0,1], 90.0::numeric),
      ('Deswa Putra Herlangga', '021124306', 'deswaputraherlangga', ARRAY[1,1,0,0,1,0,1,1,0,0,0,0,0,0,1,0,0], 80.0::numeric),
      ('Fadriansyah Maulana Zafirah', '021125063', 'fadriansyahmaulanazafirah', ARRAY[1,1,1,1,1,1,1,1,1,0,0,1,1,1,1,1,1], 100.0::numeric),
      ('Muhammad Fiki Maulana', '021125064', 'muhammadfikimaulana', ARRAY[0,0,1,1,1,0,0,1,0,1,1,1,0,1,1,1,1], 100.0::numeric),
      ('Atharazka Hamizan', '021125067', 'atharazkahamizan', ARRAY[1,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1], 100.0::numeric),
      ('Ramdhani Arsal Putra Huda', '021125109', 'ramdhaniarsalputrahuda', ARRAY[1,1,1,1,0,1,1,0,1,1,0,1,1,1,1,1,1], 100.0::numeric),
      ('M. Miski Sugariansyah', '021125158', 'mmiskisugariansyah', ARRAY[0,0,0,1,0,0,0,0,0,0,0,1,1,1,0,0,0], 0.0::numeric)
    ) AS t(full_name, nim, norm_name, att, job_p3dk)
  LOOP
    _pid := NULL;
    _div_id := NULL;

    -- Cari profil berdasarkan nama ternormalisasi persis
    SELECT p.id, p.division_id INTO _pid, _div_id
    FROM public.profiles p
    WHERE regexp_replace(lower(p.full_name), '[^a-z0-9]', '', 'g') = _rec.norm_name
    LIMIT 1;

    -- Fallback pencocokan substring nama jika belum ketemu
    IF _pid IS NULL AND length(_rec.norm_name) >= 5 THEN
      SELECT p.id, p.division_id INTO _pid, _div_id
      FROM public.profiles p
      WHERE regexp_replace(lower(p.full_name), '[^a-z0-9]', '', 'g') LIKE '%' || _rec.norm_name || '%'
         OR _rec.norm_name LIKE '%' || regexp_replace(lower(p.full_name), '[^a-z0-9]', '', 'g') || '%'
      LIMIT 1;
    END IF;

    -- Fallback pencocokan NPM jika belum ketemu (kecuali NPM kembar)
    IF _pid IS NULL AND _rec.nim <> '' AND _rec.nim <> '021124315' THEN
      SELECT p.id, p.division_id INTO _pid, _div_id
      FROM public.profiles p
      WHERE trim(COALESCE(p.nim, '')) = _rec.nim
      LIMIT 1;
    END IF;

    IF _pid IS NULL THEN
      RAISE NOTICE 'Profil tidak ditemukan di DB: % (NPM: %)', _rec.full_name, _rec.nim;
      CONTINUE;
    END IF;

    -- Pastikan terdaftar di kepanitiaan P3DK
    INSERT INTO public.proker_assignments (proker_id, profile_id, role_type, seksi_name)
    VALUES (_p3dk_id, _pid, 'anggota', 'Kepanitiaan')
    ON CONFLICT (proker_id, profile_id, role_type, seksi_name) DO NOTHING;

    -- Sinkronkan kehadiran untuk 17 rapat Excel (rapat lain di web tetap aman)
    DELETE FROM public.attendance
    WHERE profile_id = _pid AND meeting_id = ANY(_meeting_ids);

    FOR _i IN 1..array_length(_meeting_ids, 1) LOOP
      IF _rec.att[_i] = 1 THEN
        INSERT INTO public.attendance (meeting_id, profile_id, status, tap_time)
        VALUES (_meeting_ids[_i], _pid, 'hadir', _tap_times[_i])
        ON CONFLICT (meeting_id, profile_id) DO UPDATE SET status = 'hadir';
      END IF;
    END LOOP;

    -- Sinkronkan Jobdesk Panitia P3DK (hanya untuk yang memiliki nilai di Excel)
    DELETE FROM public.jobdesks
    WHERE profile_id = _pid AND proker_id = _p3dk_id;

    IF _rec.job_p3dk IS NOT NULL THEN
      INSERT INTO public.jobdesks (profile_id, division_id, proker_id, title, description, status, timing)
      VALUES (
        _pid,
        _div_id,
        _p3dk_id,
        'Jobdesk Panitia P3DK',
        format('Tugas Kepanitiaan P3DK (Nilai: %s%%)', to_char(_rec.job_p3dk, 'FM990.0')),
        CASE WHEN _rec.job_p3dk > 0 THEN 'disetujui'::public.jobdesk_status ELSE 'ditugaskan'::public.jobdesk_status END,
        'Sebelum Acara'
      );
    END IF;
  END LOOP;
END $$;
