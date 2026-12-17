-- Private, per-user state for Vivienda / Idealista Tracker.
-- Public seed files remain in GitHub Pages; personal data never belongs in the repo.

create table if not exists public.vivienda_tracker_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now()
);

create table if not exists public.vivienda_tracker_revisions (
  user_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  primary key (user_id, revision)
);

alter table public.vivienda_tracker_state enable row level security;
alter table public.vivienda_tracker_revisions enable row level security;

drop policy if exists "Users can read their own tracker state" on public.vivienda_tracker_state;
create policy "Users can read their own tracker state"
  on public.vivienda_tracker_state for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can read their own tracker revisions" on public.vivienda_tracker_revisions;
create policy "Users can read their own tracker revisions"
  on public.vivienda_tracker_revisions for select to authenticated
  using (auth.uid() = user_id);

revoke insert, update, delete on public.vivienda_tracker_state from anon, authenticated;
revoke insert, update, delete on public.vivienda_tracker_revisions from anon, authenticated;
grant select on public.vivienda_tracker_state to authenticated;
grant select on public.vivienda_tracker_revisions to authenticated;

create or replace function public.save_vivienda_tracker_state(
  p_expected_revision bigint,
  p_payload jsonb
)
returns table (new_revision bigint, saved_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_current_revision bigint;
  v_new_revision bigint;
  v_saved_at timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'invalid_expected_revision' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  -- Serialize first-time saves too, when no state row exists yet.
  perform 1 from auth.users u where u.id = v_user_id for update;
  if not found then
    raise exception 'user_not_found' using errcode = '28000';
  end if;
  if octet_length(p_payload::text) > 2000000 then
    raise exception 'payload_too_large' using errcode = '22023';
  end if;

  select s.revision into v_current_revision
    from public.vivienda_tracker_state s
    where s.user_id = v_user_id
    for update;

  if not found then
    if p_expected_revision <> 0 then
      raise exception 'revision_conflict:expected=0' using errcode = '40001';
    end if;
    v_new_revision := 1;
    insert into public.vivienda_tracker_state(user_id, revision, payload, updated_at)
      values (v_user_id, v_new_revision, p_payload, v_saved_at);
  else
    if v_current_revision <> p_expected_revision then
      raise exception 'revision_conflict:current=%', v_current_revision using errcode = '40001';
    end if;
    v_new_revision := v_current_revision + 1;
    update public.vivienda_tracker_state
      set revision = v_new_revision, payload = p_payload, updated_at = v_saved_at
      where user_id = v_user_id;
  end if;

  insert into public.vivienda_tracker_revisions(user_id, revision, payload, created_at)
    values (v_user_id, v_new_revision, p_payload, v_saved_at);

  return query select v_new_revision, v_saved_at;
end;
$$;

revoke all on function public.save_vivienda_tracker_state(bigint, jsonb) from public, anon;
grant execute on function public.save_vivienda_tracker_state(bigint, jsonb) to authenticated;
