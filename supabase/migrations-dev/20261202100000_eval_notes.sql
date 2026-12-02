-- Caedes Row, created by Kymarli Fisher.
-- Eval notes for the agents to query (D-14). DEV PROJECT ONLY (caedes-row-dev): eval data never
-- touches the live project (D-92). Applied only after Khma merges (D-95).

create table public.eval_notes (
  id bigint generated always as identity primary key,
  run text not null,                                  -- e.g. 'run-04-seed7'
  measure text not null,                              -- e.g. 'hunter ritual win %'
  value numeric,
  pass boolean,                                       -- D-73 pass line result; null when not a pass line
  details jsonb not null default '{}'::jsonb,
  recorded_at timestamptz not null default now(),
  constraint eval_notes_run_measure_key unique (run, measure)
);

comment on table public.eval_notes is
  'Caedes Row eval journal numbers (D-13, D-14). Written by the simulator push script with the service role. Dev only.';

-- D-92, D-97: no access for the game client. RLS on with no policies, and no grants to anon or
-- authenticated; only the service role (server-side scripts and agents) reads and writes.
alter table public.eval_notes enable row level security;
alter table public.eval_notes force row level security;
revoke all on table public.eval_notes from public, anon, authenticated;
grant select, insert, update, delete on table public.eval_notes to service_role;
