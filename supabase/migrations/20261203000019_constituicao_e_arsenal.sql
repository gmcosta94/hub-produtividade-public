-- O Sistema em duas partes.
--
-- Constituição: os pilares, o O QUÊ. Um documento curto que diz o que precisa
-- estar acontecendo para o sistema funcionar, mais os limites.
-- Arsenal de técnicas: o COMO. Técnicas e rituais que servem a um pilar e
-- podem mudar sempre, sem emendar a Constituição.
--
-- Os textos em si são pessoais e entram por scripts/emendar_textos.py; aqui
-- só a estrutura: o tipo "tecnica", o pilar de cada texto, os textos que saem
-- de cena (guardados, não apagados) e os métodos de estudo, que passam para a
-- área de Estudos.

alter table public.estrategia drop constraint estrategia_tipo_check;
alter table public.estrategia
  add constraint estrategia_tipo_check
  check (tipo in ('pilar', 'processo', 'limite', 'plano', 'regra', 'tecnica'));

-- Os seis pilares, na ordem em que aparecem.
alter table public.estrategia
  add column pilar text check (pilar in ('areas', 'escalas', 'prioridade', 'captura', 'foco', 'para'));

comment on column public.estrategia.pilar is
  'A que pilar da Constituição uma técnica serve: areas, escalas, prioridade, captura, foco ou para.';

-- Os textos de regra que a Constituição nova absorve saem de vez, com o
-- histórico de emendas (cascata). Antes, soltam quem apontava para eles.
update public.parametro set estrategia_id = null
 where estrategia_id in (select id from public.estrategia
                          where chave in ('pilares', 'limites', 'tamanhos_do_dia', 'pesos_dos_habitos'));
update public.habito set estrategia_id = null
 where estrategia_id in (select id from public.estrategia
                          where chave in ('pilares', 'limites', 'tamanhos_do_dia', 'pesos_dos_habitos'));
update public.registro set estrategia_id = null
 where estrategia_id in (select id from public.estrategia
                          where chave in ('pilares', 'limites', 'tamanhos_do_dia', 'pesos_dos_habitos'));
delete from public.estrategia
 where chave in ('pilares', 'limites', 'tamanhos_do_dia', 'pesos_dos_habitos');

-- Os processos que ficam viram técnicas do Arsenal, cada uma com o seu pilar.
update public.estrategia set tipo = 'tecnica', pilar = 'escalas'  where chave in ('plano_em_escalas', 'ritual_inicio', 'ritual_fim');
update public.estrategia set tipo = 'tecnica', pilar = 'captura'  where chave = 'captura';
update public.estrategia set tipo = 'tecnica', pilar = 'foco'     where chave = 'sessao_de_foco';

-- Métodos de estudo são estratégia da área de Estudos, não do Sistema.
update public.estrategia e
   set area_id = a.id, tipo = 'processo', pilar = null
  from public.area a
 where a.tipo = 'vida' and lower(a.nome) = 'estudos'
   and e.chave in ('estudo_videos', 'estudo_livros');

-- Os limites da Constituição, com nomes curtos para a coluna de Limites.
update public.parametro set descricao = 'Tarefas em Fazendo' where chave = 'fazendo_max';
update public.parametro set descricao = 'Projetos pessoais ativos' where chave = 'projetos_ativos_max';
update public.parametro set descricao = 'Projetos ativos por cliente' where chave = 'projetos_por_cliente_max';
update public.parametro set descricao = 'Projetos ativos no total' where chave = 'projetos_total_max';
update public.parametro set descricao = 'Áreas em foco no ciclo' where chave = 'areas_em_foco_max';
update public.parametro set descricao = 'Hábitos em construção' where chave = 'habitos_essenciais_max';

-- Emenda com motivo vale para a Constituição. As técnicas do Arsenal mudam a
-- qualquer hora: o histórico continua guardado, o motivo é opcional.
create or replace function public.guardar_versao_da_estrategia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_motivo  text := nullif(trim(current_setting('hub.motivo_emenda', true)), '');
  v_sistema boolean;
begin
  if old.corpo = '' then
    return new;
  end if;

  select tipo = 'sistema' into v_sistema from public.area where id = new.area_id;
  if v_sistema and new.tipo <> 'tecnica' and v_motivo is null then
    raise exception 'Emenda à Constituição precisa de motivo (use emendar_estrategia).';
  end if;

  insert into public.estrategia_versao (estrategia_id, corpo, motivo)
  values (old.id, old.corpo, v_motivo);
  return new;
end;
$$;

revoke execute on all functions in schema public from public, anon;
