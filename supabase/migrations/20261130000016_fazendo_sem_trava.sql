-- Fazendo deixa de recusar a quarta tarefa. O limite (fazendo_max) vira a
-- recomendação: acima dele o quadro da semana mostra a coluna em vermelho,
-- sugerindo devolver ou terminar uma tarefa. O limite de tarefas por dia
-- (espacos_extras_dia) continua sendo trava.

update public.parametro
   set descricao = 'Tarefas em Fazendo recomendadas ao mesmo tempo (acima disso o quadro avisa)'
 where chave = 'fazendo_max';

create or replace function public.arrumar_tarefa()
returns trigger
language plpgsql
as $$
declare
  v_max    int;
  v_no_dia int;
begin
  new.titulo := trim(new.titulo);
  if new.titulo = '' then
    raise exception 'A tarefa precisa de um título.';
  end if;

  -- O projeto dá a área e, se a tarefa não disser, o objetivo.
  if new.projeto_id is not null then
    select area_id, coalesce(new.objetivo_id, objetivo_id)
      into new.area_id, new.objetivo_id
      from public.projeto where id = new.projeto_id;
  elsif new.objetivo_id is not null then
    select area_id into new.area_id from public.objetivo where id = new.objetivo_id;
  end if;

  if new.estado = 'feita' then
    if tg_op = 'INSERT' or old.estado <> 'feita' then
      new.feita_em := now();
    end if;
  else
    new.feita_em := null;
  end if;

  -- O dia manda na semana: a tarefa do dia é da semana desse dia.
  if new.dia is not null then
    new.semana := public.inicio_da_semana(new.dia);
  end if;

  -- Tarefa com dia ou semana já foi decidida: sai da entrada.
  if (new.dia is not null or new.semana is not null) and new.estado = 'entrada' then
    new.estado := 'aberta';
  end if;

  -- Só tarefa aberta e com semana pode estar em andamento.
  if new.estado <> 'aberta' or new.semana is null then
    new.em_andamento := false;
  end if;

  -- Fazendo não tem trava: passar de fazendo_max é permitido, e o quadro
  -- avisa a sobrecarga (coluna em vermelho, sugerindo pausar ou terminar uma).

  if new.dia is not null and new.estado = 'aberta'
     and (tg_op = 'INSERT' or old.dia is distinct from new.dia or old.estado <> 'aberta') then
    select valor::int into v_max from public.parametro where chave = 'espacos_extras_dia';
    select count(*) into v_no_dia
    from public.tarefa
    where dia = new.dia and estado in ('aberta', 'feita') and id is distinct from new.id;
    if v_max is not null and v_no_dia >= v_max then
      raise exception 'Este dia já tem % tarefas. Tire uma ou deixe esta para outro dia.', v_max;
    end if;
  end if;

  return new;
end;
$$;

revoke execute on all functions in schema public from public, anon;
