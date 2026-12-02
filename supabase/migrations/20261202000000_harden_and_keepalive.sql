-- Caedes Row, created by Kymarli Fisher.
-- Applied to caedes-row-dev and caedes-row-live only after Khma merges (D-95).

-- 1. Security advisor fix (D-92, D-97).
-- rls_auto_enable() is the event trigger function behind "enable RLS on new tables automatically".
-- It only needs to run as an event trigger, so nobody calling the Data API should be able to execute it.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 2. Keep-alive (D-92).
-- A harmless function the daily GitHub job calls with the public key, so free projects never pause.
-- It reads no tables and returns 1.
create or replace function public.keepalive()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select 1;
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon;
