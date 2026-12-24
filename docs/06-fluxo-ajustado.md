# Fluxo ajustado (19/11/2026)

O hub é um fluxo só, dentro da moldura do Sistema. A tela Sistema desenha
este mapa e explica cada elo (o que faz, a base teórica, com quem se liga,
onde entra a escolha da pessoa e quais regras valem). O conteúdo de cada elo
está em `app/src/lib/fluxo.ts`; os números vêm de `parametro` e os textos
da Constituição entram pela `chave` de cada estratégia.

```
            Sistema: regras e limites em cada escala
  Áreas ──> Visão de longo prazo
    │  └──> Plano do ciclo ──> Projetos
    │         │  ▲                │
    ▼         ▼  ┆ revisão        ▼
  Hábitos   Plano semanal <──── Tarefas <── Captura
    │         │  ▲                              │
    └──────>  Plano do dia                      ▼
              │  ▲                            Notas
              ▼  ┆
            Sessões de foco
```

- O plano desce de escala (ciclo → semana → dia → sessão); a revisão sobe
  (fim do dia, sexta, fim do ciclo), com o assistente.
- A única coisa existe no ciclo e no dia; a semana herda a do ciclo.
- Projetos ficam entre o objetivo do ciclo e as tarefas (o P do PARA).

## Fase 1 (feita)

Migração `20261119000012_visao_e_ciclo_guiado.sql`:

- `area.visao` (com `visao_em`): a visão de longo prazo mora na área; a
  tela Plano monta a visão inteira a partir delas.
- `ciclo.unica_coisa`, `ciclo.horas_livres`, `ciclo.planejado_em`.
- `objetivo.por_que`, `objetivo.pronto_quando`, `objetivo.obstaculos`: o
  objetivo em três fases (definir, planejar, executar), que é a leitura do
  hub para a Inteligência Pragmática.
- Parâmetros `horas_nivel_leve|moderado|intenso` (1, 3, 5 h por semana).
- `conferir_ciclo(p_ciclo)`: cada regra do Sistema vira uma linha (valor,
  limite, ok). A carga dos objetivos é comparada com `horas_livres ×
  margem_capacidade`.

Tela Plano: ciclo sem plano abre o plano guiado em seis passos (capacidade,
áreas com visão e modo, única coisa, objetivos, hábitos, conferência).
Planejado, mostra o resumo e "Rever o plano". Hoje mostra a única coisa do
ciclo acima da do dia.

## Ajustes de 20/11/2026

- A visão de longo prazo vem antes do ciclo: é o Norte, escrito por área, e
  fica no alto do Plano (recolhível), não dentro de um passo do ciclo.
- Passo 1 do ciclo é a semana base (`semana_base_bloco`, migração
  `20261120000013_semana_base.sql`): blocos que se repetem por dia da semana,
  com área opcional. Os blocos "para o ciclo" somam a capacidade, e um
  gatilho mantém `ciclo.horas_livres` igual a essa soma. Um ciclo novo
  copia a semana base do anterior (`copiar_semana_base`). Na fase 3, os
  blocos do dia saem daqui.
- Passo Áreas: o modo de cada área e, para as que não estão em foco, o
  padrão mínimo do ciclo (a baseline). A visão aparece só para leitura.
- Passo Hábitos: revisão completa (criar, editar, mudar o peso, guardar e
  voltar). Guardar é desativar sem perder o histórico.
- O ciclo pode ser interrompido (encerra hoje e guarda) ou excluído (apaga
  ciclo, objetivos e semana base; projetos e tarefas ficam sem objetivo).
- Os objetivos ficam salvos para a conferência e para o plano semanal, que
  vai buscá-los na fase 2.

## Fase 2: o plano semanal (20/11/2026)

Migração `20261120000014_quadro_da_semana.sql`: `tarefa.semana` (domingo),
`tarefa.objetivo_id` e `tarefa.em_andamento`, parâmetro `fazendo_max` (3).
`arrumar_tarefa` passa a tirar o objetivo do projeto, a semana do dia e a
limitar Fazendo. `v_tarefa` ganha `semana`, `objetivo_id`, `objetivo` e
`em_andamento`.

O Plano tem duas abas, Ciclo e Semana (abre na Semana quando o ciclo está
planejado). A Semana (`app/src/telas/Semana.tsx`) navega entre semanas e
mostra, no alto, os objetivos do ciclo e a única coisa (aberto quando a
semana ainda está vazia), com "+ tarefa" por objetivo. Depois vêm a
intenção e a revisão de sexta e o quadro:

- Backlog: tarefas abertas sem semana ou que ficaram de semana anterior.
- A fazer / Fazendo: abertas na semana; Fazendo é `em_andamento`.
- Feito: feitas na semana.

Criar direto na coluna, arrastar entre colunas (computador), tocar para
editar, marcar o dia (vai para os espaços de Hoje), ligar a objetivo,
projeto ou área, e excluir. No celular, uma coluna por vez.

## Projetos e Tarefas, e hábitos em camadas (27/11/2026)

Migração `20261127000015_projetos_e_camadas.sql`:

- `projeto.estado` ganha `algum_dia`; `projeto.cliente` (texto livre) separa
  as frentes do trabalho. O limite de ativos vale por frente: pessoais (sem
  cliente) até `projetos_ativos_max`, cada cliente até
  `projetos_por_cliente_max` (2), sem diferença de maiúsculas.
- `v_projeto` ganha `cliente` e `tarefas_na_semana`; `v_tarefa`, `cliente`.
- A conferência do ciclo conta só projetos pessoais e fala em hábitos em
  construção.

A aba Tarefas virou **Projetos e Tarefas**, em três faixas:

1. Entrada: cada item vira tarefa, projeto ou nota, é feito na hora (regra
   dos 2 minutos) ou descartado.
2. Quadro de projetos: Algum dia (inclui pausados) · Ativos · Concluídos
   (recolhido). Projeto ativo sem tarefa na semana aparece "sem próxima ação".
3. Quadro da semana: o mesmo componente do Plano (`QuadroDaSemana`, em
   `app/src/telas/Semana.tsx`). Os dois leem o banco; mexer num muda o outro.

Sem subtarefas: tarefa grande demais é projeto.

Hábitos: os pesos do banco continuam `essencial`, `base` e `livre`, e na
tela viram **Em construção**, **Padrão mínimo** e **Acompanhamento**. O
acompanhamento aparece em fichas (um toque marca; número abre a folha), sem
"0 de 5", sem ✕ e sem pendência. Hábito em construção que bate a meta 4
semanas seguidas recebe a sugestão de passar para acompanhamento.

A tela de Hábitos (sem tabela nova; lê `v_habito_registro`, `v_habito_semana`
e `metrica_registro`):

- Barra do alto: Dia | Histórico (duas metades iguais), o filtro de áreas
  numa lista que abre, com mais de uma escolha (nenhuma = todas; fica
  lembrado no aparelho), e "+ Novo hábito". As vagas de "em construção"
  continuam globais.
- As três camadas ficam empilhadas, no mesmo formato de linha, porque
  qualquer formato (sim ou não, quantidade) cabe em qualquer camada. A
  hierarquia aparece em três tracinhos no título e na faixa à esquerda das
  linhas (forte em construção, leve no padrão mínimo, nenhuma no
  acompanhamento). Hoje usa o mesmo formato (desde 01/12/2026, sem as fichas).
- Cada camada tem uma frase do que ela é; "Em construção" mostra as vagas
  (`habitos_essenciais_max`) e aparece mesmo vazia, como vaga aberta.
- Não há mais lista separada para gerenciar: tocar no nome de um hábito
  abre a edição, com Guardar e Histórico. Os guardados ficam recolhidos no
  pé da tela e voltam pela mesma folha. O passo de hábitos do plano do ciclo
  continua usando o cadastro em lista.
- A folha do hábito tem também **Excluir**, que apaga o hábito e todo o
  histórico dele (o banco apaga os registros em cascata), com confirmação na
  própria folha. Guardar continua sendo o caminho sem perda.

A página de uma área foi reorganizada: a visão de longo prazo aparece
inteira logo abaixo do nome (com a cor da área, editável no lugar), depois
quatro números da semana (hábitos marcados, padrão mínimo na meta, foco e
estudo, projetos ativos) e as seções em cartões com cabeçalho e ação: padrão
mínimo, objetivo no ciclo e estratégia de um lado; hábitos (com "+ Novo
hábito" já na área), projetos e tarefas sem projeto, e notas do outro.
- Modo **Histórico**: um calendário por hábito nas últimas 12 semanas (uma
  coluna por semana, domingo no alto), com a faixa das semanas que bateram a
  meta; medidas como o peso viram uma linha com máximo e mínimo. Tocar num
  hábito no Histórico (ou em Histórico, na folha de edição) abre seis meses numa folha. O resumo é
  neutro ("na meta em 8 de 11 semanas"); não há sequência nem contador de
  falhas.

## Fazendo sem trava (30/11/2026)

Migração `20261130000016_fazendo_sem_trava.sql`: `arrumar_tarefa` deixa de
recusar a tarefa além de `fazendo_max`. O parâmetro vira a recomendação: com
mais tarefas em Fazendo do que ele, o quadro da semana pinta a coluna (e a aba,
no celular) de vermelho, mostra "4 de 3" e sugere pausar uma (de volta para A
fazer) ou terminar antes de puxar outra. O limite de tarefas por dia continua
sendo trava.

## Projetos sem trava (30/11/2026)

Migração `20261130000017_projetos_sem_trava.sql`: os limites de projetos
ativos deixam de recusar e viram aviso no quadro de projetos, como Fazendo.
Pessoais acima de `projetos_ativos_max` (3) ou um cliente acima de
`projetos_por_cliente_max` (2) deixam a coluna Ativos em vermelho, com a frente
em excesso escrita no aviso e a etiqueta do cliente em vermelho nos cartões. O
total acima de `projetos_total_max` (7, novo) deixa a coluna em amarelo. Os
três ficam em Sistema › Limites em números.

## Blocos do dia, Em revisão e prioridade (30/11/2026)

Migração `20261130000018_blocos_do_dia.sql`.

**Blocos do dia (time-blocking).** Tabela `bloco` (data, início, fim, nome,
tarefa e área opcionais) e view `v_bloco`. Em Hoje, o cartão "Blocos do dia"
mostra hoje ou amanhã (para planejar no fim do expediente) como uma folha de
horários de um dia só, no formato da semana base: das 9h às 20h (ou mais, se
algum bloco passar disso), com uma linha no horário de agora e os blocos que
passaram mais leves. Tocar num horário vazio cria um bloco; arrastar move de
15 em 15 minutos; a borda de baixo muda a duração; tocar abre a folha, com
Excluir. No celular, segura-se o bloco antes de arrastar, para o dedo poder
rolar a página. Blocos que se sobrepõem são permitidos e dividem a largura. Um dia vazio pode começar pela semana
base do ciclo (`blocos_da_semana_base`). O bloco pode atender a uma tarefa da
semana (as do dia primeiro, por prioridade); sem nome, leva o da tarefa, e a
tarefa pode ser concluída pelo próprio bloco.

Versões: guardam-se a atual (as linhas de `bloco`) e a primeira. "Plano
pronto" (`fechar_plano_do_dia`) grava os blocos daquele momento em
`dia.plano_inicial`; mudar depois marca `dia.replanejado_em`, e o cartão
oferece "Ver o plano original". Sem histórico de cada mudança: o que importa
no fim do dia é o plano de partida contra o que ficou.

**Em revisão.** Quinta coluna do quadro da semana (`tarefa.em_revisao`): a
tarefa saiu das mãos da pessoa e espera retorno, aprovação ou conferência.
Não conta no limite de Fazendo. Como Fazendo, vale para a semana: na virada,
volta ao Backlog para ser decidida de novo. No computador o Backlog virou uma
faixa no alto (recolhível, lembrado no aparelho) e as outras quatro colunas
ficam lado a lado; no celular são cinco abas.

**Ajustes de 01/12/2026.** No computador, os blocos ficam na coluna da
esquerda, abaixo dos espaços; a da direita fica com hábitos e foco. Os hábitos
de Hoje passam a usar o formato da tela Hábitos: as três camadas com os
tracinhos e a faixa à esquerda, a semana em marcas e o nome que abre a edição.
O acompanhamento deixa de ser fichas e vira linhas como as outras camadas.

**Prioridade.** `tarefa.prioridade` (alta, média, baixa ou nenhuma). Só ordena
(alta, média, sem, baixa, dentro de cada coluna e nos espaços de Hoje) e
aparece como etiqueta; não gera aviso nem cobrança.

## Constituição e Arsenal (03/12/2026)

Migração `20261203000019_constituicao_e_arsenal.sql`. O Sistema passa a ter
duas partes:

- **Constituição** (o quê): um texto curto, "Pilares e limites", com os seis
  pilares (áreas da vida, plano em escalas, a Única Coisa, captura, trabalho
  focado e PARA), cada um com o critério de "em dia", e três limites: trabalho
  em andamento (Fazendo e projetos ativos), áreas em foco e hábitos em
  construção. Mudar é emenda, com motivo.
- **Arsenal de técnicas** (o como): textos do tipo `tecnica`, cada um com o
  pilar a que serve (`estrategia.pilar`), agrupados por pilar. Mudam a qualquer
  hora; o histórico continua guardado, sem motivo obrigatório.

Os textos antigos de pilares, limites, tamanhos do dia e pesos dos hábitos
foram apagados, com o histórico. Os métodos de estudo passaram para a
estratégia da área de Estudos. A coluna de Limites mostra só os seis números
dos três limites.

O mapa segue o fluxograma de 03/12/2026: escalas do plano à esquerda (visão,
ciclo, semana, dia), as peças à direita (áreas, hábitos, projetos, notas,
tarefas) e duas práticas em amarelo (captura e sessões de foco). Setas roxas
passam pela pergunta da Única Coisa; tracejadas são revisões. Tocar numa peça
mostra o que ela faz, o pilar, as ligações, os limites e as técnicas do pilar.

## Enxugamento do dia, dos hábitos e do ciclo (03/12/2026)

- **Dia**: sem tamanho (mínimo, normal, cheio) e sem espaços de tarefas. Hoje
  tem a única coisa, os blocos do dia, a captura, os hábitos e o foco. As
  colunas `dia.tamanho` e `tarefa.dia` ficam como legado; o parâmetro
  `espacos_extras_dia` saiu.
- **Hábitos em duas camadas**: em construção (`essencial`, com limite) e rotina
  (`livre`, meta à vista, sem cobrança). O antigo `base` virou rotina. A
  versão mínima de um hábito continua valendo.
- **Ciclo sem capacidade**: saíram horas por nível, margem, horas livres e o
  limite de objetivos por área. O plano guiado tem quatro passos (áreas, única
  coisa, objetivos, hábitos), e a conferência, no último, olha a única coisa e
  os três limites. A semana base fica recolhida no fim do ciclo, como molde
  dos blocos de Hoje.
- **Sprint de 1 ou 2 semanas**: escolhida no ciclo (`ciclo.semanas_por_sprint`).
  As sprints de 2 semanas contam a partir da semana em que o ciclo começa e a
  última não passa do fim dele (`sprint_de`). O quadro, Projetos e Tarefas e
  os blocos usam a sprint; hábitos e foco continuam por semana, e a revisão do
  assistente também (a testar).

## Visual (03/12/2026)

Cada tela abre com o ícone dela num selo e, abaixo do nome, as telas com que
se liga ("Liga com"). Cada seção abre com um ícone, e a ação que pertence a ela
(ver a semana dos hábitos, o histórico de foco, como fazer uma sessão) fica à
direita do título, em vez de solta no pé. O menu do computador usa os mesmos
ícones da barra do celular.

## Profissional e pessoal (12/12/2026)

Migração `20261212000021_contexto_profissional_pessoal.sql`. Tarefas de
trabalho e estudo juntas com as pessoais eram coisa demais num quadro só, e
dois quadros em lugares diferentes eram piores de acompanhar. A escolha foi um
switch, e não duas faixas no mesmo quadro: abertas juntas, as faixas voltavam a
ser informação demais.

- **O contexto vem da área**: `area.contexto` (`profissional` ou `pessoal`).
  Carreira e Estudos são profissionais; muda na página da área. Projeto e
  tarefa herdam da área (`v_projeto.contexto`, `v_tarefa.contexto`). Tarefa sem
  área guarda o seu (`tarefa.contexto`), escolhido na folha da tarefa, que
  começa no quadro à vista.
- **Um quadro por vez**: o switch Profissional | Pessoal fica no título de
  Projetos e Tarefas e no quadro da sprint do Plano, e vale para o quadro da
  sprint e o de projetos. A escolha fica no aparelho
  (`app/src/lib/contexto.ts`). A entrada continua única: capturar não pede
  decisão. Hábitos, notas e os blocos do dia não mudam; nas listas de escolha,
  áreas e projetos aparecem em dois grupos, o contexto à vista primeiro.
- **Limites por contexto**, porque o profissional cabe no expediente e o
  pessoal nas horas fora dele, que são menos:
  - Fazendo: `fazendo_profissional_max` (o antigo `fazendo_max`, 3) e
    `fazendo_pessoal_max` (2).
  - Projetos ativos: `projetos_profissionais_max` (o antigo total menos os
    pessoais), `projetos_por_cliente_max` (só no profissional) e
    `projetos_pessoais_max` (o antigo `projetos_ativos_max`, que agora conta as
    áreas pessoais, e não mais os projetos sem cliente).
  - Continuam sem trava. No pessoal, o total acima deixa Ativos em vermelho;
    no profissional, um cliente acima deixa em vermelho e o total, em amarelo.
- A conferência do ciclo conta os projetos profissionais e os pessoais.
- O campo de cliente do projeto só aparece em área profissional.

## Hábitos: objetivo e mínimo; ícone e cor das áreas (23/12/2026)

Migração `20261223000022_habito_objetivo_e_visual_das_areas.sql`.

- **Objetivo e mínimo escritos**: `habito.objetivo` (o que conta como
  cumprido) e `habito.versao_minima`, agora chamado "mínimo aceitável" na tela.
  O cadastro segue a ordem nome, área, objetivo, mínimo e frequência. A camada
  (em construção ou rotina) fica no alto da folha, ao lado do título; o formato
  (sim ou não, o padrão, ou quantidade) é um seletor discreto ao lado do rótulo
  do objetivo.
- **Três registros no sim ou não**: ✓✓ objetivo cumprido (`feito`), ✓ mínimo
  (`minimo`) e ✕ não feito (`nao`), sem círculos; o marcado ganha o fundo da
  cor do estado. O mínimo conta para a semana, como já contava. Segurar um
  botão abre a folha do dia (dispensar, observação).
- **Cores dos estados**: petróleo para o objetivo, sálvia (verde-claro) para o
  mínimo, grená leve para o não feito; sem registro continua cinza-claro.
  As caixinhas da semana ficaram maiores e, quando a linha tem espaço, vão para
  logo antes dos botões (container query em `.grupos`).
- **Ícone e cor da área**: `area.icone` e `area.cor`, editáveis tocando no selo
  da página da área. O app guarda os dois em `app/src/lib/areas.ts`
  (`corDaArea`, `iconeDaArea`, carregados pelo App). As folhas de hábito ganham o
  selo e a cor da área escolhida (`Folha` aceita `selo`, `lado` e `cor`).

## Próximas fases

2. ~~Plano semanal com quadro~~ (feito em 20/11/2026, ver abaixo). A
   capacidade saiu em 03/12/2026.
3. ~~Blocos de tempo no dia~~ (feito em 30/11/2026). Falta ligar as sessões
   de foco a uma tarefa ou bloco, com o que será entregue.
4. Revisões amarradas: fim do dia, sexta e fim do ciclo, com o assistente.


## Identidade "Papel e petróleo" e virada da sprint (24/12/2026)

- **Identidade**: proposta desenhada e aprovada em 24/12. Neutros levemente quentes; petróleo é a única cor de ação (some o índigo da reflexão e o grafite do Sistema); âmbar só para a única coisa do dia; o trio dos hábitos (petróleo, sálvia, grená) vale para o app todo, com o grená também marcando limite passado. As cores de área são conteúdo: aparecem em ícone, ponto e no topo da página da área, nunca em botão. Títulos de tela em Bricolage Grotesque, resto em Inter. Rótulos em letra normal, sem caixa alta. Instrução fica no ⓘ ao lado do título da seção.
- **Menu lateral**: marca (alvo com centro âmbar) e, no pé, as áreas em foco no ciclo, no lugar do e-mail.
- **Projetos e Tarefas**: uma parte por vez, em abas (Sprint, Projetos, Entrada com contador).
- **Página da área**: o topo ganha a cor da área, com a visão de longo prazo em destaque.
- **Virada da sprint**: quando a sprint acaba, o que estava em Fazendo ou Em revisão continua na mesma coluna da sprint nova, marcado como "ficou de uma sprint anterior"; o que estava em A fazer volta para o backlog com a mesma marca. A regra fica em `v_tarefa`, sem agendamento.

## Nome: Munin e Huginn (24/12/2026)

- O app se chama **Munin**, o corvo da memória de Odin; o assistente, **Huginn**, o corvo do pensamento. A marca mostra os dois frente a frente, com o ponto âmbar (a única coisa) entre eles; Huginn é o corvo translúcido, e o avatar dele é esse corvo sozinho, olhando para a esquerda.
- O menu lateral usa os nomes sérios das telas. Huginn é a exceção: tem esse nome no menu e fica embaixo, separado das telas.
- Dentro das telas, as referências entram no título, com o nome sério em cima e a explicação no ⓘ. Notas virou a **Penseira** (de Harry Potter: o lugar para guardar o que está na cabeça e rever com calma). As outras telas podem ganhar metáforas do mesmo jeito.
