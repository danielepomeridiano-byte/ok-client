-- OkClient - Fase 3: RPC SECURITY DEFINER per revisione pubblica tramite public_token

-- 1. Restituisce i dati essenziali del cliente e i suoi post ordinati per scheduled_date
create or replace function public.get_client_review_data(p_public_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client record;
  v_posts jsonb;
begin
  select id, name, language_code
  into v_client
  from public.clients
  where public_token = p_public_token
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'channel', p.channel,
        'scheduled_date', p.scheduled_date,
        'image_url', p.image_url,
        'caption', p.caption,
        'status', p.status,
        'client_feedback', p.client_feedback
      )
      order by p.scheduled_date asc nulls last, p.created_at asc
    ),
    '[]'::jsonb
  )
  into v_posts
  from public.posts p
  where p.client_id = v_client.id;

  return jsonb_build_object(
    'client', jsonb_build_object(
      'name', v_client.name,
      'language_code', coalesce(v_client.language_code, 'it')
    ),
    'posts', v_posts
  );
end;
$$;

-- 2. Aggiorna lo stato e il feedback di un post verificando public_token e appartenenza
create or replace function public.submit_post_review(
  p_public_token uuid,
  p_post_id uuid,
  p_status text,
  p_feedback text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client_id uuid;
  v_updated record;
begin
  if p_status not in ('approved', 'changes_requested') then
    raise exception 'Stato non valido: %', p_status;
  end if;

  select id
  into v_client_id
  from public.clients
  where public_token = p_public_token
  limit 1;

  if not found then
    raise exception 'Token non valido';
  end if;

  update public.posts
  set
    status = p_status,
    client_feedback = case
      when p_status = 'changes_requested' then nullif(trim(coalesce(p_feedback, '')), '')
      else null
    end,
    updated_at = now()
  where id = p_post_id
    and client_id = v_client_id
  returning id, status, client_feedback, updated_at
  into v_updated;

  if not found then
    raise exception 'Post non trovato per questo cliente';
  end if;

  return jsonb_build_object(
    'id', v_updated.id,
    'status', v_updated.status,
    'client_feedback', v_updated.client_feedback,
    'updated_at', v_updated.updated_at
  );
end;
$$;

revoke all on function public.get_client_review_data(uuid) from public;
grant execute on function public.get_client_review_data(uuid) to anon, authenticated;

revoke all on function public.submit_post_review(uuid, uuid, text, text) from public;
grant execute on function public.submit_post_review(uuid, uuid, text, text) to anon, authenticated;
