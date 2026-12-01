CREATE TABLE public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  zone text NOT NULL CHECK (zone IN ('indoor', 'outdoor', 'vip')),
  table_number smallint NOT NULL CHECK (table_number BETWEEN 1 AND 6),
  capacity smallint NOT NULL CHECK (capacity IN (2, 4, 6)),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved')),
  reservation_name text,
  guest_count smallint,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT restaurant_tables_zone_number_unique UNIQUE (zone, table_number),
  CONSTRAINT restaurant_tables_reservation_state_check CHECK (
    (status = 'available' AND reservation_name IS NULL AND guest_count IS NULL)
    OR
    (status = 'reserved' AND reservation_name IS NOT NULL AND guest_count BETWEEN 1 AND capacity)
  )
);

GRANT SELECT ON public.restaurant_tables TO anon, authenticated;
GRANT ALL ON public.restaurant_tables TO service_role;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view restaurant tables"
  ON public.restaurant_tables
  FOR SELECT
  TO anon, authenticated
  USING (true);

INSERT INTO public.restaurant_tables (zone, table_number, capacity) VALUES
  ('indoor', 1, 2), ('indoor', 2, 4), ('indoor', 3, 4), ('indoor', 4, 6), ('indoor', 5, 2), ('indoor', 6, 4),
  ('outdoor', 1, 2), ('outdoor', 2, 4), ('outdoor', 3, 6), ('outdoor', 4, 4), ('outdoor', 5, 2), ('outdoor', 6, 4),
  ('vip', 1, 4), ('vip', 2, 6), ('vip', 3, 6), ('vip', 4, 4), ('vip', 5, 6), ('vip', 6, 4);

CREATE OR REPLACE FUNCTION public.reserve_restaurant_table(
  p_zone text,
  p_table_number integer,
  p_nickname text,
  p_guest_count integer
)
RETURNS public.restaurant_tables
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_table public.restaurant_tables;
  v_nickname text;
BEGIN
  v_nickname := pg_catalog.btrim(p_nickname);
  IF v_nickname IS NULL OR v_nickname = '' OR pg_catalog.length(v_nickname) > 40 THEN
    RAISE EXCEPTION USING MESSAGE = 'กรุณากรอกชื่อเล่นไม่เกิน 40 ตัวอักษร';
  END IF;
  IF p_guest_count IS NULL OR p_guest_count < 1 THEN
    RAISE EXCEPTION USING MESSAGE = 'จำนวนลูกค้าต้องอย่างน้อย 1 คน';
  END IF;

  SELECT * INTO v_table
  FROM public.restaurant_tables
  WHERE zone = p_zone AND table_number = p_table_number
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING MESSAGE = 'ไม่พบโต๊ะที่เลือก';
  END IF;
  IF v_table.status <> 'available' THEN
    RAISE EXCEPTION USING MESSAGE = 'โต๊ะนี้มีผู้จองแล้ว';
  END IF;
  IF p_guest_count > v_table.capacity THEN
    RAISE EXCEPTION USING MESSAGE = 'จำนวนลูกค้าเกินความจุของโต๊ะ';
  END IF;

  UPDATE public.restaurant_tables
  SET status = 'reserved', reservation_name = v_nickname, guest_count = p_guest_count, updated_at = pg_catalog.now()
  WHERE id = v_table.id
  RETURNING * INTO v_table;

  RETURN v_table;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_restaurant_table(text, integer, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reserve_restaurant_table(text, integer, text, integer) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cancel_restaurant_table(
  p_zone text,
  p_table_number integer,
  p_nickname text
)
RETURNS public.restaurant_tables
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_table public.restaurant_tables;
  v_nickname text;
BEGIN
  v_nickname := pg_catalog.btrim(p_nickname);
  IF v_nickname IS NULL OR v_nickname = '' THEN
    RAISE EXCEPTION USING MESSAGE = 'กรุณากรอกชื่อเล่น';
  END IF;

  SELECT * INTO v_table
  FROM public.restaurant_tables
  WHERE zone = p_zone AND table_number = p_table_number
  FOR UPDATE;

  IF NOT FOUND OR v_table.status <> 'reserved' THEN
    RAISE EXCEPTION USING MESSAGE = 'โต๊ะนี้ไม่มีรายการจอง';
  END IF;
  IF pg_catalog.lower(v_table.reservation_name) <> pg_catalog.lower(v_nickname) THEN
    RAISE EXCEPTION USING MESSAGE = 'ชื่อเล่นไม่ตรงกับผู้จอง';
  END IF;

  UPDATE public.restaurant_tables
  SET status = 'available', reservation_name = NULL, guest_count = NULL, updated_at = pg_catalog.now()
  WHERE id = v_table.id
  RETURNING * INTO v_table;

  RETURN v_table;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_restaurant_table(text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_restaurant_table(text, integer, text) TO anon, authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables;