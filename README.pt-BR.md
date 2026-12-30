# Munin

[English](README.md) | **Português**

**Um sistema pessoal de planejamento e hábitos, com as regras de negócio escritas em SQL e um assistente de IA, o Huginn, que lê tudo e só propõe.**

React + TypeScript (PWA) · Postgres/Supabase com RLS · Edge Functions em Deno · Claude API · Cloudflare

<p align="center">
  <img src="docs/imagens/hoje-computador.png" alt="Hoje: a única coisa do dia, os blocos do dia e os hábitos em construção e de rotina" width="860">
</p>

> Vitrine pública. O desenvolvimento acontece num repositório privado desde 16/11/2026 (41 commits até esta atualização); aqui ficam o código, os documentos de decisão e as telas, sem o conteúdo pessoal.

## O problema

Tarefas num app, hábitos num caderno, horas de foco em outro, notas soltas, metas espalhadas por planilhas. Cada ferramenta funciona sozinha, e nenhuma conversa com a outra. Pior: somando as regras de vários métodos de produtividade, o plano pedia dezenas de metas por mês. Cada uma cabia sozinha; o conjunto, não.

O Munin parte de uma ideia simples: **mapear tudo e se comprometer com pouco.** Ele guarda o mapa inteiro, mas limita quantas coisas podem estar em jogo ao mesmo tempo. Quando um limite é atingido, o banco recusa ou avisa em vez de aceitar mais uma.

## O fluxo

Tudo no app é um fluxo só: o plano desce de escala, do longo prazo até a sessão de foco, e a revisão sobe. São três escalas, cada uma com a sua única coisa: o ciclo (de tamanho variável), a sprint (uma ou duas semanas) e o dia.

```mermaid
flowchart TB
  subgraph Sistema["Sistema: a Constituição (pilares e limites)"]
    direction TB
    Areas[Áreas da vida] --> Visao[Visão de longo prazo]
    Areas --> Habitos[Hábitos<br/>em construção e rotina]
    Visao --> Ciclo[Ciclo<br/>única coisa e objetivos]
    Ciclo --> Sprint[Sprint<br/>quadro de tarefas]
    Sprint --> Dia[Dia<br/>única coisa e blocos]
    Dia --> Foco[Sessões de foco]
    Ciclo --> Projetos
    Projetos --> Tarefas
    Entrada[Entrada] --> Tarefas
    Entrada --> Notas[Notas: a Penseira]
    Tarefas --> Sprint
    Habitos --> Dia
    Foco -. revisão .-> Dia
    Dia -. revisão .-> Sprint
    Sprint -. revisão .-> Ciclo
  end
```

A tela Sistema é a "Constituição" do app: seis pilares, cada um apoiado num autor (Ali Abdaal, Cal Newport, Gary Keller, David Allen, Tiago Forte), os limites editáveis e um mapa clicável de como as peças se ligam. Ao lado fica o Arsenal de técnicas, que diz como cumprir cada pilar. A Constituição só muda por emenda, com o motivo escrito e o histórico guardado; o Arsenal muda a qualquer hora.

## Telas

| | |
|---|---|
| ![Quadro da sprint](docs/imagens/sprint.png) | ![Página de uma área](docs/imagens/area.png) |
| **Projetos e Tarefas**: o quadro da sprint (Backlog, A fazer, Fazendo, Em revisão e Feito), um contexto por vez, profissional ou pessoal, cada um com os seus limites. | **Área**: a visão de longo prazo, o modo (em foco, manutenção ou pausa), o padrão mínimo, os hábitos da semana e os projetos ligados. |
| ![Sistema: como as peças se ligam](docs/imagens/sistema-mapa.png) | ![Huginn, o assistente](docs/imagens/huginn.png) |
| **Sistema**: o mapa das peças ao lado dos limites. | **Huginn**: uma conversa que lê o app por ferramentas e, quando faz sentido, deixa uma proposta para a pessoa aceitar ou recusar. |

<p align="center">
  <img src="docs/imagens/hoje-celular.png" alt="Hoje no celular" width="260">
  &nbsp;&nbsp;
  <img src="docs/imagens/habitos-celular.png" alt="Hábitos no celular" width="260">
</p>

No celular, o app é instalável (PWA), com abas no rodapé e uma coluna por vez. Todas as telas usam dados fictícios.

## Decisões de engenharia

**Regra de negócio mora no banco.** O app não decide se um dia conta para a meta da semana, se cabe mais uma área em foco ou onde a sprint começa. Isso é SQL: views para leitura, funções para escrita e gatilhos para os limites. O app lê `v_*`, chama funções e, quando o banco recusa com `raise exception`, mostra a mensagem que já vem escrita para a pessoa.

- 23 migrations numeradas, sem ORM: 23 tabelas, 11 views, 42 funções e 33 gatilhos.
- Toda tabela tem row-level security; sem login, a API não lê nada. Toda view usa `security_invoker`.
- Exemplos de regra:
  - No máximo 2 áreas em foco no ciclo e 3 hábitos em construção: para adotar um novo, outro passa para a rotina. Esses limites travam.
  - "Fazendo" tem limite por contexto (3 no profissional, 2 no pessoal), e os projetos ativos também. Passar do limite deixa a coluna em vermelho em vez de travar; "Em revisão" fica fora da conta, porque o trabalho já saiu das mãos da pessoa.
  - Na virada da sprint, o que estava em Fazendo ou Em revisão continua na sprint nova, e o que estava em A fazer volta para o backlog. É uma view (`v_tarefa`), não uma rotina noturna: nada é gravado até a pessoa mexer no cartão.
  - Um hábito tem objetivo e versão mínima. O mínimo conta para a semana, e não existe sequência de dias a quebrar.
- `sprint_de(dia)` e `inicio_da_semana(dia)` são as únicas definições de sprint e de semana (de domingo a sábado); o app e o assistente usam as duas.

**Uma camada semântica para pessoas e para a IA.** As mesmas views que a tela usa alimentam o assistente: `revisao_da_semana()` devolve a semana inteira em JSON, e a meta semanal de um hábito tem uma única definição (`v_habito_registro`), usada por todos.

**Um assistente que propõe, não executa.** Duas Edge Functions (Deno + TypeScript) usam a Claude API:

- **Revisão da semana**: saída estruturada (JSON Schema), validada antes de chegar à tela. No máximo 3 observações e 3 propostas, todo número citado precisa existir nos dados, e os ids e valores propostos são conferidos contra o catálogo.
- **Conversa**: 9 ferramentas de leitura com esquema estrito (semana, área, hábito, foco, projeto, notas, Sistema...) e uma ferramenta `propor`. O laço tem limite de rodadas, e o histórico é guardado exatamente como volta da API.
- Nada muda no app sem a pessoa aceitar: a proposta vira mudança por `decidir_proposta()`, com o login de quem decide, e os gatilhos de limite continuam valendo.
- A chave da API fica só nos segredos do Supabase; a autenticação é conferida no código da função.

**Leveza como requisito de produto.** Toda função nova passa por uma pergunta: ela reduz compromissos simultâneos ou acrescenta cobrança? Por isso não há metas mensais nem sequências, o mínimo de um hábito conta, o limite de Fazendo avisa em vez de punir, e cada escala tem uma única coisa.

## Nome e identidade

**Munin** e **Huginn** são os corvos de Odin: memória e pensamento. O app guarda; o assistente pensa e propõe. No menu, as telas têm nomes sérios (Hoje, Hábitos, Notas); dentro delas, a metáfora pode aparecer no título: Notas é a **Penseira**.

A identidade visual, "Papel e petróleo", segue poucas regras:

- neutros quentes e **uma única cor de ação** (petróleo) em todas as telas;
- âmbar só para a única coisa, grená só para limite passado;
- a cor de cada área aparece só no ícone, no ponto e no topo da página da área;
- títulos em Bricolage Grotesque, texto em Inter, e as instruções vão para um ⓘ em vez de ficarem soltas na tela.

## Como o projeto é tocado

- **Docs primeiro.** Antes do código, um briefing e as decisões em [`docs/`](docs): o modelo de dados, a ordem de construção, a integração entre módulos, a arquitetura do assistente e o fluxo ajustado. Quando uma decisão muda, o documento muda junto.
- **Largura antes de profundidade.** Primeiro todos os módulos em corte mínimo e ligados entre si; depois o aprofundamento de cada um. Um módulo perfeito e isolado é só mais um lugar para registrar.
- **Ciclos curtos com o usuário real.** Cada lote é testado no banco local e no navegador (computador e celular, claro e escuro), mostrado localmente e só então publicado. O feedback de uso vira o próximo lote.
- **Par de programação com IA.** O projeto é feito com o [Claude Code](https://claude.com/claude-code): eu defino o produto, as regras e a ordem, e reviso o que entra; o agente implementa, testa e documenta. Os commits registram a coautoria.
- **Dados pessoais fora do repositório.** Conteúdo pessoal fica no banco e numa pasta fora do git; o repositório tem só estrutura, e as telas acima usam dados fictícios.

## Stack

| Camada | Escolha |
|---|---|
| Banco e regras | Postgres (Supabase): migrations em SQL, views com `security_invoker`, funções plpgsql, gatilhos, RLS |
| App | React 19, TypeScript, Vite, PWA (vite-plugin-pwa), CSS próprio com tema claro e escuro |
| IA | Claude API em Supabase Edge Functions (Deno): saídas estruturadas, ferramentas com esquema estrito, cache de prompt |
| Publicação | Cloudflare Workers (arquivos estáticos), a cada push na `main`; migrations com `supabase db push` |
| Qualidade | `tsc`, oxlint, Prettier; backup com restauração de teste (`scripts/backup.sh --testar`) |

```
app/                  o app (telas em src/telas, peças comuns em src/componentes)
supabase/migrations/  o banco, em SQL numerado
supabase/functions/   o assistente (revisão da semana e conversa)
supabase/seed.sql     áreas e limites iniciais
scripts/              carga de conteúdo, emendas em lote, backup
docs/                 decisões e especificações
```

## Rodar localmente

Precisa de [Docker](https://docker.com) aberto e [Node](https://nodejs.org) 22 ou mais novo. Um comando faz o resto:

```bash
git clone https://github.com/gmcosta94/hub-produtividade-public.git
cd hub-produtividade-public
node scripts/experimentar.mjs
```

Ele sobe o banco no seu computador, carrega um ciclo fictício em andamento, cria um usuário de teste, instala o app e abre o navegador em `http://localhost:5174`. O e-mail e a senha aparecem no terminal. Na primeira vez o Docker baixa as imagens do Supabase, cerca de 5 GB em disco; depois leva segundos.

- `node scripts/experimentar.mjs --zerado` começa sem os dados fictícios. Vale para um banco novo: o que já foi carregado não é apagado.
- `node scripts/experimentar.mjs --parar` desliga o banco e guarda o que você fez.

Nada sai do seu computador. Testado no macOS; no Windows e no Linux ainda não.

O Huginn aparece na tela, mas não responde nessa cópia: ele depende de uma função na nuvem e de uma chave da API da Anthropic.

## Documentos

- [`docs/06-fluxo-ajustado.md`](docs/06-fluxo-ajustado.md): o fluxo atual, as fases feitas e as próximas.
- [`docs/05-assistente.md`](docs/05-assistente.md): a arquitetura do assistente de IA.
- [`docs/04-integracao.md`](docs/04-integracao.md): o que liga os módulos.
- [`docs/02-modelo-de-dados.md`](docs/02-modelo-de-dados.md): tabelas e convenções.
- [`CLAUDE.md`](CLAUDE.md): as regras do projeto, para pessoas e para o agente.

## Estado

Em uso diário e em construção. Próximos passos: trazer as notas antigas para a Penseira, com pastas e ligações a áreas e projetos, e amarrar as revisões (fim do dia, fim da sprint e fim do ciclo) com o Huginn.
