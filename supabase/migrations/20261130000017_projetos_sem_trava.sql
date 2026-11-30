-- Projetos ativos deixam de ser recusados acima do limite, como Fazendo. Os
-- limites viram recomendação, e o quadro de projetos avisa:
--   pessoais acima de projetos_ativos_max         → vermelho
--   um cliente acima de projetos_por_cliente_max   → vermelho
--   total acima de projetos_total_max (novo, 7)    → amarelo
-- Os três ficam em parametro, editáveis em Sistema. O gatilho continua só para
-- limpar o nome do cliente.

insert into public.parametro (chave, valor, unidade, descricao) values
  ('projetos_total_max', 7, 'projetos', 'Projetos ativos no total, somando trabalho e pessoais (acima disso o quadro avisa em amarelo)')
on conflict (chave) do nothing;

update public.parametro
   set descricao = 'Projetos pessoais (sem cliente) ativos ao mesmo tempo (acima disso o quadro avisa em vermelho)'
 where chave = 'projetos_ativos_max';

update public.parametro
   set descricao = 'Projetos ativos por cliente do trabalho (acima disso o quadro avisa em vermelho)'
 where chave = 'projetos_por_cliente_max';

create or replace function public.conferir_projetos_ativos()
returns trigger
language plpgsql
as $$
begin
  -- Sem trava: os limites de projetos ativos são avisos do quadro.
  new.cliente := nullif(trim(new.cliente), '');
  return new;
end;
$$;

revoke execute on all functions in schema public from public, anon;
