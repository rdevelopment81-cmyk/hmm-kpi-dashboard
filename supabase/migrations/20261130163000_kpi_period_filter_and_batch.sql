-- Batch RPC untuk menghitung KPI semua anggota sekaligus dengan filter periode opsional
-- (_from_date dan _to_date bersifat opsional; jika NULL maka menghitung seluruh periode)
CREATE OR REPLACE FUNCTION public.calculate_all_kpi(
  _from_date date DEFAULT NULL,
  _to_date date DEFAULT NULL
)
RETURNS TABLE (
  profile_id uuid,
  attendance_pct numeric,
  jobdesk_pct numeric,
  total_meetings int,
  attended int,
  total_jobs int,
  approved_jobs int,
  kpi_score numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _w_att numeric := 0.5;
  _w_job numeric := 0.5;
BEGIN
  SELECT COALESCE(attendance_weight, 0.5), COALESCE(jobdesk_weight, 0.5)
    INTO _w_att, _w_job
    FROM public.kpi_settings WHERE id = 1;

  IF _w_att IS NULL THEN _w_att := 0.5; END IF;
  IF _w_job IS NULL THEN _w_job := 0.5; END IF;

  RETURN QUERY
  WITH meeting_counts AS (
    SELECT
      p.id AS pid,
      count(m.id)::int AS total_m
    FROM public.profiles p
    LEFT JOIN public.meetings m
      ON (
        m.division_id IS NULL
        OR m.division_id = p.division_id
        OR EXISTS (
          SELECT 1 FROM public.proker_assignments pa
          WHERE pa.proker_id = m.proker_id AND pa.profile_id = p.id
        )
      )
      AND (_from_date IS NULL OR m.meeting_date >= _from_date)
      AND (_to_date IS NULL OR m.meeting_date <= _to_date)
    GROUP BY p.id
  ),
  att_counts AS (
    SELECT
      a.profile_id AS pid,
      count(*)::int AS att_m
    FROM public.attendance a
    JOIN public.meetings m ON m.id = a.meeting_id
    WHERE a.status::text IN ('hadir', 'telat')
      AND (_from_date IS NULL OR m.meeting_date >= _from_date)
      AND (_to_date IS NULL OR m.meeting_date <= _to_date)
    GROUP BY a.profile_id
  ),
  job_counts AS (
    SELECT
      j.profile_id AS pid,
      count(*)::int AS total_j,
      count(*) FILTER (WHERE j.status = 'disetujui')::int AS app_j
    FROM public.jobdesks j
    WHERE (_from_date IS NULL OR COALESCE(j.deadline, (j.created_at AT TIME ZONE 'Asia/Jakarta')::date) >= _from_date)
      AND (_to_date IS NULL OR COALESCE(j.deadline, (j.created_at AT TIME ZONE 'Asia/Jakarta')::date) <= _to_date)
    GROUP BY j.profile_id
  )
  SELECT
    p.id AS profile_id,
    round(
      CASE
        WHEN COALESCE(mc.total_m, 0) > 0
          THEN LEAST((COALESCE(ac.att_m, 0)::numeric / mc.total_m) * 100.0, 100.0)
        ELSE 0::numeric
      END,
      2
    ) AS attendance_pct,
    round(
      CASE
        WHEN COALESCE(jc.total_j, 0) > 0
          THEN LEAST((COALESCE(jc.app_j, 0)::numeric / jc.total_j) * 100.0, 100.0)
        ELSE 0::numeric
      END,
      2
    ) AS jobdesk_pct,
    COALESCE(mc.total_m, 0) AS total_meetings,
    COALESCE(ac.att_m, 0) AS attended,
    COALESCE(jc.total_j, 0) AS total_jobs,
    COALESCE(jc.app_j, 0) AS approved_jobs,
    round(
      (
        CASE
          WHEN COALESCE(mc.total_m, 0) > 0
            THEN LEAST((COALESCE(ac.att_m, 0)::numeric / mc.total_m) * 100.0, 100.0)
          ELSE 0::numeric
        END * _w_att
      ) + (
        CASE
          WHEN COALESCE(jc.total_j, 0) > 0
            THEN LEAST((COALESCE(jc.app_j, 0)::numeric / jc.total_j) * 100.0, 100.0)
          ELSE 0::numeric
        END * _w_job
      ),
      2
    ) AS kpi_score
  FROM public.profiles p
  LEFT JOIN meeting_counts mc ON mc.pid = p.id
  LEFT JOIN att_counts ac ON ac.pid = p.id
  LEFT JOIN job_counts jc ON jc.pid = p.id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_all_kpi(date, date) TO authenticated;
NOTIFY pgrst, 'reload schema';
