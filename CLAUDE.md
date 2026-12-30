# Hub de organização e produtividade

## Regras do projeto

- Responder em português.
- O objetivo do produto é leveza. Ao propor uma função, preferir a versão que reduz compromissos simultâneos, e não a que acrescenta metas, contadores ou cobranças.
- O hub é para pensar, não para armazenar. Toda área usa as mesmas seis peças; antes de criar uma tabela ou tela específica de uma área, verificar se as peças já resolvem.
- O módulo Sistema é a Constituição (seção 7): as outras telas executam os processos e os limites escritos nele.
- Os limites (áreas em foco, espaços do dia, capacidade) são regra de negócio, não detalhe de tela.
- Ordem de construção (decisão de 16/11/2026, que substitui a regra de uma fase a cada duas semanas): primeiro todos os módulos em corte mínimo e ligados entre si, depois o aprofundamento de cada um. O que liga os módulos é a área e o projeto. Ver `docs/04-integracao.md`.
- A Constituição foi enxugada em 16/11/2026 e de novo em 03/12/2026 (ver `docs/06-fluxo-ajustado.md`): três escalas (ciclo, sprint de 1 ou 2 semanas, dia), sem metas mensais, ciclo de tamanho variável, sem capacidade nem tamanho do dia, e hábitos em duas camadas (`essencial` = em construção, `livre` = rotina).
- Conteúdo de notas pessoais, visão de longo prazo e dados de saúde e de família não vão para arquivos versionados, logs nem serviços externos além do banco escolhido e do assistente (seção 10). Exemplos em docs e testes usam dados fictícios.
- Especificações e decisões ficam em `docs/`.

## Como rodar (banco local)

```bash
colima start        # Docker leve; necessário para o Supabase local
supabase start -x studio,imgproxy,storage-api,realtime,logflare,vector,edge-runtime,supavisor,postgres-meta,mailpit
supabase db reset   # recria o banco: migrations + seed.sql
scripts/carregar_conteudo.sh   # hábitos, métricas e textos da Constituição, de dados/conteudo/
```

- `scripts/carregar_conteudo.sh` só insere o que falta; não sobrescreve o que já está no banco. Para apontar para outro banco: `DB_URL=... scripts/carregar_conteudo.sh`.

App (React + Vite, em `app/`):

```bash
scripts/preparar_app_local.sh   # grava app/.env.local e cria o usuário de teste local (refazer após db reset)
npm --prefix app run dev        # http://localhost:5174, apontando para o banco local
npm --prefix app run build && npm --prefix app run lint
```

- O app lê views `v_*` e chama funções do banco; regra de negócio fica em SQL. "Este dia conta para a semana?" só é respondido por `v_habito_registro`.
- View nova precisa de `security_invoker = true`, `revoke all ... from anon` e `grant select ... to authenticated`.
- O app marca hábitos e métricas por `marcar_habito` e `marcar_metrica`, e sessões por `iniciar_sessao`, `encerrar_sessao` e `lancar_sessao`, não por escrita direta nas tabelas. Apagar uma sessão é a exceção: é um `delete` em `registro`.
- Ciclo, objetivo, semana, projeto, tarefa, nota, dia e os cadastros (área, parâmetro) são escritos direto nas tabelas; os limites ficam em gatilhos (`conferir_areas_em_foco`, `arrumar_tarefa`). Quando o banco recusa com `raise exception`, a mensagem já vem escrita para a pessoa (`textoDoErro` em `app/src/lib/dados.ts`).
- As telas se chamam por `ir({ tela, id })` (`app/src/lib/dados.ts`): uma área abre um projeto, um projeto abre uma nota. `Habitos` e `Foco` aceitam `embutido` para aparecer dentro de outra tela; `Habitos` também aceita `soHoje` (sem semana nem seletor de dia).
- Blocos do dia (time-blocking): tabela `bloco`, view `v_bloco`, `fechar_plano_do_dia` (grava a primeira versão em `dia.plano_inicial`) e `blocos_da_semana_base`. Tela em `app/src/telas/BlocosDoDia.tsx`, dentro de Hoje (coluna da esquerda): grade de um dia, 9h às 20h, criar tocando no vazio, arrastar para mover, borda de baixo para a duração.
- Quadro da sprint: Backlog, A fazer, Fazendo (`em_andamento`), Em revisão (`em_revisao`, fora do limite de Fazendo) e Feito; a coluna sai de `colunaDa` (`app/src/lib/tarefas.ts`). Prioridade opcional em `tarefa.prioridade`.
- Profissional e pessoal: `area.contexto` (Carreira e Estudos profissionais); projeto e tarefa herdam da área, tarefa sem área guarda o seu (`tarefa.contexto`). O quadro da sprint e o de projetos mostram um contexto por vez (`SwitchDeContexto`, escolha no aparelho em `app/src/lib/contexto.ts`), cada um com os seus limites (`fazendo_profissional_max`, `fazendo_pessoal_max`, `projetos_profissionais_max`, `projetos_por_cliente_max`, `projetos_pessoais_max`). A entrada é única.
- Sprint: `ciclo.semanas_por_sprint` (1 ou 2). `sprint_de(dia)` (no app, `useSprint` em `app/src/lib/sprint.ts`) é a única definição de onde a sprint começa e acaba; `tarefa.semana` guarda o início da sprint (o gatilho `arrumar_tarefa` normaliza qualquer dia dela). Hábitos e foco continuam por semana. `tarefa.dia`, `dia.tamanho` e `ciclo.horas_livres` são legado, sem uso nas telas.
- `revisao_da_semana()` devolve a semana inteira em JSON, para o assistente.
- O assistente tem duas funções (Deno, TypeScript): `supabase/functions/assistente` (revisão da semana) e `supabase/functions/conversa` (conversa com ferramentas de leitura), com o código comum em `supabase/functions/_compartilhado/`. Publicar: `supabase functions deploy assistente conversa --use-api`. A chave da API fica só nos segredos do Supabase (`scripts/configurar_chave_da_api.sh`), nunca no app nem no repositório. Testar localmente: `deno run --allow-net --allow-env --allow-read supabase/functions/assistente/index.ts` com `SUPABASE_URL`, `SUPABASE_ANON_KEY` e, para não gastar, `ANTHROPIC_BASE_URL` apontando para uma API falsa. Dependências npm só em versões com mais de uma semana.
- O assistente lê tudo e só escreve em `revisao`, `proposta`, `conversa` e `mensagem`; a mudança no hub acontece quando a pessoa aceita (`decidir_proposta`). O histórico da conversa vai para a API exatamente como voltou: nunca editar nem apagar mensagens do meio de `conversa.historico`.
- Para mudar textos da Constituição em lote: editar `dados/conteudo/constituicao/` e rodar `scripts/emendar_textos.py "motivo"`, que gera o SQL das emendas. O `indice.csv` tem `pilar` (para técnicas) e `area` (vazio = Sistema).
- O Sistema tem a Constituição (tipo `pilar`, texto "Pilares e limites", emenda com motivo) e o Arsenal de técnicas (tipo `tecnica`, agrupado por `estrategia.pilar`, muda sem motivo). Os pilares, os limites mostrados e o mapa estão em `app/src/lib/fluxo.ts`.
- Layout responsivo (`app/src/index.css`, fim do arquivo): celular em uma coluna com abas no alto; tablet (768 px ou mais) um pouco mais largo; computador (1024 px ou mais) com menu lateral e telas em colunas (`.colunas`, `.coluna`, `.larga-estreita`). Em Tarefas e Notas, o celular mostra uma parte por vez e o computador mostra tudo lado a lado, só com CSS (`.coluna-do-quadro.ativa`, `.lista-detalhe.com-nota`).
- Tela branca: `ErroDoApp` (em `app/src/main.tsx`) mostra o erro de desenho com Recarregar; o `index.html` tem uma rede de segurança que, se o código não abrir em 12 s, apaga o cache do service worker e recarrega uma vez por sessão. No Cloudflare, arquivo inexistente responde 404 (`not_found_handling: none`; as telas vão no `#`), para o service worker nunca guardar o index.html no lugar do código.
- Versão nova: `app/src/lib/atualizacao.ts` (o mesmo do hub financeiro) procura atualização ao abrir, a cada meia hora e quando a janela volta a ficar visível, e recarrega sozinho quando nada está sendo editado. Por isso o PWA usa `registerType: 'prompt'`.
- Hábitos: `habito.objetivo` e `habito.versao_minima` (mínimo aceitável); no sim ou não, ✓✓ = `feito` (objetivo), ✓ = `minimo`, ✕ = `nao`, e o mínimo conta para a semana. Área tem `icone` e `cor`, lidos por `corDaArea`/`iconeDaArea` (`app/src/lib/areas.ts`, carregados no App) e mostrados por `SinalDaArea`/`SeloDaArea`.
- Componentes compartilhados em `app/src/componentes/`: `Folha` (painel que sobe do rodapé, com `selo`, `lado` e `cor` opcionais), `Texto` (leitor de Markdown), `Estrategias` (os textos de uma área, com emenda e histórico), `Icones` e `Titulos`.
- Identidade "Papel e petróleo" (24/12/2026, fim de `app/src/index.css`): neutros quentes, petróleo como única cor de ação em todas as telas (os grupos de telas não têm mais cor própria), âmbar só para a única coisa, grená para limite passado, cor de área só em ícone, ponto e topo da página da área. Títulos de tela em Bricolage Grotesque e o resto em Inter (`@fontsource-variable`, importados em `main.tsx`). Marca em `componentes/Marca.tsx`. Texto de instrução vai para o ⓘ (`Dica`, ou `ajuda` em `TituloDoBloco`), não solto na tela. Projetos e Tarefas mostra uma parte por vez (abas Sprint, Projetos, Entrada).
- Nome: o app se chama **Munin** e o assistente **Huginn** (os corvos de Odin: memória e pensamento; decisão de 24/12/2026). Marca e avatar em `componentes/Marca.tsx` (`Marca`, `Huginn`). O menu usa os nomes sérios das telas; Huginn é a exceção, com botão próprio no pé do menu (`.botao-huginn`). Dentro da tela, a metáfora pode ir no título e o nome sério na linha de cima (`antes` com `.nome-serio`, e `icone` ou `selo` em `TituloDaTela`): Notas é a Penseira.
- Virada da sprint: tarefa aberta em Fazendo ou Em revisão de uma sprint passada aparece na sprint de hoje pela `v_tarefa` (que troca `semana` e expõe `sobrou_de`); a de A fazer volta para o backlog. Nada é gravado até a pessoa mexer no cartão.
- Visual: toda tela abre com `TituloDaTela` (ícone num selo e as telas vizinhas, de `VIZINHAS` em `app/src/lib/fluxo.ts`); toda seção, com `TituloDoBloco` (ícone e, à direita, a ação da seção). Link de seção vai no título dela, não solto no pé.
- Portas próprias, para rodar junto com o hub financeiro: app em 5174, API em 55321, Postgres em 55322.
- `psql` vem do libpq do Homebrew: `/opt/homebrew/opt/libpq/bin/psql postgresql://postgres:postgres@127.0.0.1:55322/postgres`.
- A semana vai de domingo a sábado. A função `inicio_da_semana` é a única definição de semana; não usar `date_trunc('week', ...)`.
- Conteúdo pessoal (hábitos, textos da Constituição) fica em `dados/conteudo/`, fora do git. O seed versionado só tem estrutura.

## Publicação (produção)

- Banco: projeto Supabase `hub-produtividade` (região sa-east-1). Vincular uma vez com `supabase link --project-ref <ref-do-projeto>`.
- Migration nova vai para a nuvem com `supabase db push --remote` (antes, conferir com `--dry-run`). Nunca rodar `db reset` contra o projeto remoto.
- Conteúdo pessoal na nuvem: `scripts/subir_conteudo.sh`. Pede a senha do banco na hora e só insere o que falta.
- Backup: `scripts/backup.sh` exporta os dados da nuvem para `dados/backups/` (fora do git), sem senha; `--testar` restaura num banco temporário local e confere tabela por tabela; `--local` exporta o banco local. O `pg_dump` roda fora do Docker porque, dentro do contêiner, a resolução de nomes falha nesta máquina.
- App: no Cloudflare (Workers com arquivos estáticos, `app/wrangler.jsonc`), publicado a cada push na `main`. No Cloudflare, o diretório raiz do build é `app`. As variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (a chave publicável do projeto) ficam nas configurações de build do Cloudflare, não no repositório.
- O trabalho acontece em branch; a `main` é o que está publicado.
- Vitrine pública: este repositório é privado; `scripts/publicar_vitrine.sh` copia a `main` para `gmcosta94/hub-produtividade-public`, sem o briefing, o `docs/03-fase-1.md`, a pasta `.claude` e o próprio script, trocando trechos pessoais e recusando termos vetados. Roda sempre, sem perguntar, logo depois de cada publicação na `main` (decisão de 30/12/2026); se a mudança aparece no README ou nas telas, atualizar os dois READMEs (inglês e português) e as imagens de `docs/imagens` no mesmo lote, com dados fictícios.
- Acesso: o usuário é criado no painel do Supabase e incluído em `membro`. Sem login, a API não lê nenhuma tabela (testado em 16/11/2026).

## Estrutura

- `docs/01-stack.md` — stack proposta e a questão do projeto Supabase.
- `docs/02-modelo-de-dados.md` — tabelas e views das seis peças; convenções de dia, semana e meta.
- `docs/04-integracao.md` — a decisão de 16/11/2026, o que liga os módulos, o que cada um tem e o que falta, e como usar o assistente.
- `docs/05-assistente.md` — arquitetura proposta do assistente de IA (ainda não implementado).
- `README.md` — apresentação do projeto para a página do GitHub.
- `supabase/migrations/` — schema em SQL numerado; `supabase/seed.sql` — áreas e parâmetros.
- `app/` — o app. Telas em `app/src/telas/`, utilitários em `app/src/lib/`.
- `scripts/` — carga do conteúdo pessoal (local e na nuvem) e preparação do app local.
- `dados/` — conteúdo pessoal (`dados/conteudo/`) e backups, fora do git.

## Convenções do banco

- Tabela nova em `public` chama `select aplicar_acesso_padrao('public.nome')` na própria migration.
- Migration que cria função termina com `revoke execute on all functions in schema public from public, anon` e dá `grant execute ... to authenticated` só ao que o app chama.
- O texto de uma estratégia muda por `emendar_estrategia(id, corpo, motivo)`. Na Constituição o motivo é obrigatório, e o histórico (`estrategia_versao`) só é escrito pelo gatilho.

## Referência

O hub financeiro (`../hub-financeiro`) é o modelo de stack e de forma de trabalho: Supabase com regras em SQL, app em React + Vite, especificações em `docs/`.
