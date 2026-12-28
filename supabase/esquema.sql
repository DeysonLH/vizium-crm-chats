-- Base de datos para cuando un cliente contrate el sistema.
-- 1) Crea un proyecto en Supabase. 2) Pega esto en SQL Editor y ejecútalo.
-- 3) En Netlify agrega SUPABASE_URL y SUPABASE_SERVICE_KEY, y vuelve a desplegar.
create table if not exists public.documentos (
  clave       text primary key,
  dato        jsonb not null,
  version     bigint not null default 1,
  actualizado timestamptz not null default now()
);
create index if not exists documentos_clave_prefijo on public.documentos (clave text_pattern_ops);

create or replace function public.tocar_actualizado() returns trigger
language plpgsql set search_path = '' as $$
begin new.actualizado := now(); return new; end $$;
drop trigger if exists documentos_actualizado on public.documentos;
create trigger documentos_actualizado before update on public.documentos
  for each row execute function public.tocar_actualizado();

-- Sin políticas: con RLS activo nadie entra con la llave pública. Solo la función
-- de Netlify, que usa la llave de servicio desde el servidor.
alter table public.documentos enable row level security;
revoke all on public.documentos from anon, authenticated;
