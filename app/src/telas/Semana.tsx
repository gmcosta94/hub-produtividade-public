import { useEffect, useState, type DragEvent, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { corDaArea } from '../lib/areas'
import { hoje, intervaloDaSemana, somarDias } from '../lib/datas'
import { useSprint, type Sprint } from '../lib/sprint'
import { textoDoErro, useConsulta, type Ir } from '../lib/dados'
import { Folha } from '../componentes/Folha'
import { useObjetivosDoCiclo, type ObjetivoDoCiclo } from '../lib/objetivos'
import { porPrioridade, type Prioridade } from '../lib/prioridade'
import { CAMPOS_DA_TAREFA, colunaDa, type Coluna, type Tarefa } from '../lib/tarefas'
import { ChipDePrioridade, EscolherPrioridade } from '../componentes/Prioridade'
import { Icone } from '../componentes/Icones'
import { SwitchDeContexto } from '../componentes/SwitchDeContexto'
import { CONTEXTOS, LIMITE_DO_FAZENDO, NOME_DO_CONTEXTO, emGrupos, useContexto, type Contexto } from '../lib/contexto'

export type CicloDaSemana = {
  id: number
  nome: string
  unica_coisa: string | null
}
type AreaCurta = { id: number; nome: string; contexto: Contexto }
type Objetivo = ObjetivoDoCiclo
type ProjetoCurto = { id: number; nome: string; area_id: number; objetivo_id: number | null; cliente: string | null }
type SemanaLinha = { intencao: string | null; revisao: string | null }

const COLUNAS: { id: Coluna; nome: string; curto: string; ajuda: string }[] = [
  {
    id: 'backlog',
    nome: 'Backlog',
    curto: 'Backlog',
    ajuda: 'Decidido, ainda sem sprint. O que sobrou de sprints anteriores volta para cá.',
  },
  { id: 'afazer', nome: 'A fazer', curto: 'A fazer', ajuda: 'O que entra nesta sprint.' },
  { id: 'fazendo', nome: 'Fazendo', curto: 'Fazendo', ajuda: 'Em andamento agora.' },
  {
    id: 'revisao',
    nome: 'Em revisão',
    curto: 'Revisão',
    ajuda: 'Saiu das suas mãos: espera retorno, aprovação ou conferência. Não conta no limite de Fazendo.',
  },
  { id: 'feito', nome: 'Feito', curto: 'Feito', ajuda: 'Concluído nesta sprint.' },
]
const CAMPOS = CAMPOS_DA_TAREFA
const BACKLOG_RECOLHIDO = 'quadro.backlogRecolhido'

// O que cada coluna grava na tarefa. O dia (legado) sai: a sprint manda.
function mudancaPara(para: Coluna, inicio: string) {
  if (para === 'backlog') return { semana: null, dia: null, em_andamento: false, em_revisao: false, estado: 'aberta' }
  if (para === 'feito') return { semana: inicio, dia: null, estado: 'feita' }
  return {
    semana: inicio,
    dia: null,
    em_andamento: para === 'fazendo',
    em_revisao: para === 'revisao',
    estado: 'aberta',
  }
}

// O plano da sprint: lembra os objetivos do ciclo e monta a sprint no quadro.
// O quadro é o mesmo de Projetos e Tarefas: mexer num lugar muda no outro.
export function PlanoSemanal({ ciclo, areas, ir }: { ciclo: CicloDaSemana | null; areas: AreaCurta[]; ir: Ir }) {
  const [dia, setDia] = useState(hoje())
  const sprint = useSprint(dia)
  if (!sprint.dados) return null
  return (
    <PlanoDaSprint
      key={sprint.dados.inicio}
      sprint={sprint.dados}
      ciclo={ciclo}
      areas={areas}
      ir={ir}
      aoMudar={setDia}
    />
  )
}

function PlanoDaSprint({
  sprint,
  ciclo,
  areas,
  ir,
  aoMudar,
}: {
  sprint: Sprint
  ciclo: CicloDaSemana | null
  areas: AreaCurta[]
  ir: Ir
  aoMudar: (dia: string) => void
}) {
  const { inicio, fim } = sprint
  const objetivos = useObjetivosDoCiclo(ciclo?.id)
  const [daSemana, setDaSemana] = useState<Tarefa[] | null>(null)
  const [pedido, setPedido] = useState<PedidoDeTarefa | null>(null)
  const emAndamento = (daSemana ?? []).filter((t) => t.estado === 'aberta').length

  return (
    <div className="plano-semanal">
      <NavegarSprint sprint={sprint} aoMudar={aoMudar} />

      <ObjetivosDoCiclo
        key={inicio}
        ciclo={ciclo}
        objetivos={objetivos.dados ?? []}
        areas={areas}
        tarefas={daSemana ?? []}
        abertoNoInicio={daSemana !== null && emAndamento === 0}
        aoCriarTarefa={(objetivoId) => setPedido({ coluna: 'afazer', objetivo_id: objetivoId, n: Date.now() })}
        ir={ir}
      />

      <IntencaoDaSemana key={`i${inicio}`} inicio={inicio} />

      <QuadroDaSemana
        inicio={inicio}
        fim={fim}
        objetivos={objetivos.dados ?? []}
        areas={areas}
        ir={ir}
        pedido={pedido}
        aoCarregarSemana={setDaSemana}
        comSwitch
      />
    </div>
  )
}

// Anda de sprint em sprint: a anterior acaba na véspera do início desta, a
// próxima começa no dia seguinte ao fim.
export function NavegarSprint({ sprint, aoMudar }: { sprint: Sprint; aoMudar: (dia: string) => void }) {
  const hojeDia = hoje()
  const estaSprint = sprint.inicio <= hojeDia && hojeDia <= sprint.fim
  return (
    <div className="navegar-semana">
      <button
        type="button"
        className="botao"
        aria-label="Sprint anterior"
        onClick={() => aoMudar(somarDias(sprint.inicio, -1))}
      >
        ‹
      </button>
      <h2 className="titulo-bloco com-icone">
        <Icone nome="sprint" tamanho={18} />
        Sprint de {intervaloDaSemana(sprint.inicio, sprint.fim)}
        {sprint.semanas === 2 && <small>2 semanas</small>}
        {!estaSprint && <small>{sprint.inicio > hojeDia ? 'próxima' : 'passada'}</small>}
      </h2>
      <button
        type="button"
        className="botao"
        aria-label="Próxima sprint"
        onClick={() => aoMudar(somarDias(sprint.fim, 1))}
      >
        ›
      </button>
      {!estaSprint && (
        <button type="button" className="link" onClick={() => aoMudar(hojeDia)}>
          esta sprint
        </button>
      )}
    </div>
  )
}

export type PedidoDeTarefa = { coluna: Coluna; objetivo_id?: number; projeto_id?: number; n: number }

// O quadro da sprint: Backlog · A fazer · Fazendo · Em revisão · Feito. Lê as tarefas do
// banco a cada mudança, então o Plano e Projetos e Tarefas mostram sempre o
// mesmo. "versao" força uma releitura quando outra parte da tela mexeu nas
// tarefas; "pedido" abre a folha de uma tarefa nova já com coluna e ligação.
export function QuadroDaSemana({
  inicio,
  fim,
  objetivos,
  areas,
  ir,
  versao = 0,
  pedido = null,
  avisoDaEntrada = true,
  aoCarregarSemana,
  aoMudar,
  comSwitch = false,
}: {
  inicio: string
  fim: string
  objetivos: Objetivo[]
  areas: AreaCurta[]
  ir: Ir
  versao?: number
  pedido?: PedidoDeTarefa | null
  avisoDaEntrada?: boolean
  aoCarregarSemana?: (tarefas: Tarefa[]) => void
  aoMudar?: () => void
  // No Plano o switch fica no quadro; em Projetos e Tarefas, no título da tela.
  comSwitch?: boolean
}) {
  const contexto = useContexto()
  const projetos = useConsulta<ProjetoCurto[]>(
    () =>
      supabase.from('projeto').select('id, nome, area_id, objetivo_id, cliente').eq('estado', 'ativo').order('nome'),
    [versao],
  )
  const backlog = useConsulta<Tarefa[]>(
    () =>
      supabase
        .from('v_tarefa')
        .select(CAMPOS)
        .eq('estado', 'aberta')
        .or(`semana.is.null,semana.lt.${inicio}`)
        .order('criado_em'),
    [inicio, versao],
  )
  const daSemana = useConsulta<Tarefa[]>(
    () =>
      supabase
        .from('v_tarefa')
        .select(CAMPOS)
        .gte('semana', inicio)
        .lte('semana', fim)
        .in('estado', ['aberta', 'feita'])
        .order('criado_em'),
    [inicio, fim, versao],
  )
  const entrada = useConsulta<{ id: number }[]>(
    () => supabase.from('tarefa').select('id').eq('estado', 'entrada'),
    [versao],
  )
  // Fazendo não trava: acima do limite do contexto a coluna fica em vermelho.
  const limiteDoFazendo = useConsulta<{ valor: number } | null>(
    () => supabase.from('parametro').select('valor').eq('chave', LIMITE_DO_FAZENDO[contexto]).maybeSingle(),
    [contexto],
  )
  const [editando, setEditando] = useState<Tarefa | Omit<PedidoDeTarefa, 'n'> | null>(null)
  const [aba, setAba] = useState<Coluna>('afazer')
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (pedido) setEditando({ coluna: pedido.coluna, objetivo_id: pedido.objetivo_id, projeto_id: pedido.projeto_id })
  }, [pedido])

  useEffect(() => {
    if (daSemana.dados) aoCarregarSemana?.(daSemana.dados)
    // aoCarregarSemana é um setState do pai: estável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daSemana.dados])

  const [backlogRecolhido, setBacklogRecolhido] = useState(() => {
    try {
      return localStorage.getItem(BACKLOG_RECOLHIDO) === '1'
    } catch {
      return false
    }
  })
  function alternarBacklog() {
    setBacklogRecolhido((v) => {
      try {
        localStorage.setItem(BACKLOG_RECOLHIDO, v ? '0' : '1')
      } catch {
        /* sem armazenamento: vale só nesta visita */
      }
      return !v
    })
  }

  // Um contexto por vez: o outro fica no switch.
  const todas = [...(backlog.dados ?? []), ...(daSemana.dados ?? [])].filter((t) => t.contexto === contexto)
  // Dentro da coluna: alta, média, sem prioridade, baixa; depois a ordem de criação.
  const porColuna = (c: Coluna) => todas.filter((t) => colunaDa(t, inicio, fim) === c).sort(porPrioridade)
  const limite = limiteDoFazendo.dados ? Number(limiteDoFazendo.dados.valor) : null
  const emAndamento = porColuna('fazendo').length
  const sobrecarga = limite !== null && emAndamento > limite

  function recarregar() {
    backlog.recarregar()
    daSemana.recarregar()
    entrada.recarregar()
    aoMudar?.()
  }

  async function mover(t: Tarefa, para: Coluna) {
    if (colunaDa(t, inicio, fim) === para) return
    const { error } = await supabase.from('tarefa').update(mudancaPara(para, inicio)).eq('id', t.id)
    setErro(error ? textoDoErro(error, 'Não foi possível mover a tarefa.') : null)
    recarregar()
  }

  function soltar(e: DragEvent, para: Coluna) {
    e.preventDefault()
    const t = todas.find((x) => x.id === arrastando)
    setArrastando(null)
    if (t) mover(t, para)
  }

  return (
    <div className="quadro-da-semana-inteiro">
      {comSwitch && <SwitchDeContexto />}
      <div className="segmentos espacado so-celular" role="tablist" aria-label="Colunas do quadro">
        {COLUNAS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={aba === c.id}
            className={
              [aba === c.id && 'ativo', c.id === 'fazendo' && sobrecarga && 'sobrecarga'].filter(Boolean).join(' ') ||
              undefined
            }
            onClick={() => setAba(c.id)}
          >
            {c.curto} {porColuna(c.id).length}
          </button>
        ))}
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <div className="quadro-da-semana">
        {COLUNAS.map((c) => (
          <section
            key={c.id}
            className={`coluna-da-semana coluna-${c.id}${aba === c.id ? ' ativa' : ''}${
              arrastando !== null ? ' recebe' : ''
            }${c.id === 'fazendo' && sobrecarga ? ' sobrecarregada' : ''}${
              c.id === 'backlog' && backlogRecolhido ? ' recolhida' : ''
            }`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => soltar(e, c.id)}
          >
            <h3 className="cabeca-da-coluna">
              {c.id === 'backlog' ? (
                <button
                  type="button"
                  className="recolher-backlog"
                  aria-expanded={!backlogRecolhido}
                  onClick={alternarBacklog}
                >
                  {c.nome}
                  <span aria-hidden="true">{backlogRecolhido ? '▸' : '▾'}</span>
                </button>
              ) : c.id === 'fazendo' && sobrecarga ? (
                `${c.nome}: sobrecarga`
              ) : (
                c.nome
              )}
              <small>
                {c.id === 'fazendo' && limite !== null
                  ? `${porColuna(c.id).length} de ${limite}`
                  : porColuna(c.id).length}
              </small>
            </h3>
            {c.id === 'revisao' && porColuna(c.id).length === 0 && <p className="ajuda pequena">{c.ajuda}</p>}
            {c.id === 'fazendo' && sobrecarga && (
              <p className="aviso-de-sobrecarga" role="status">
                Acima das {limite} combinadas no {NOME_DO_CONTEXTO[contexto].toLowerCase()}. Pause uma (de volta para A
                fazer) ou termine antes de puxar outra.
              </p>
            )}
            {avisoDaEntrada && c.id === 'backlog' && (entrada.dados ?? []).length > 0 && (
              <p className="ajuda">
                {(entrada.dados ?? []).length} na entrada para decidir.{' '}
                <button type="button" className="link" onClick={() => ir({ tela: 'tarefas' })}>
                  Abrir a entrada
                </button>
              </p>
            )}
            <ul className="cartoes-da-coluna">
              {porColuna(c.id).map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    className={`cartao-da-tarefa${t.estado === 'feita' ? ' feita' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(t.id))
                      e.dataTransfer.effectAllowed = 'move'
                      setArrastando(t.id)
                    }}
                    onDragEnd={() => setArrastando(null)}
                    onClick={() => setEditando(t)}
                  >
                    <span className="titulo-da-tarefa">
                      {t.cliente && <small className="chip neutro">{t.cliente}</small>}
                      {t.estado !== 'feita' && <ChipDePrioridade prioridade={t.prioridade} />}
                      {t.titulo}
                    </span>
                    <small>
                      {t.area && <i className="ponto-da-area" style={{ background: corDaArea(t.area) }} />}
                      {[
                        t.projeto ?? t.objetivo ?? t.area,
                        c.id === 'backlog' && t.semana && 'ficou de uma sprint anterior',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
            {c.id !== 'feito' && (
              <NovaNaColuna inicio={inicio} coluna={c.id} contexto={contexto} aoCriar={recarregar} aoErrar={setErro} />
            )}
          </section>
        ))}
      </div>
      <p className="ajuda">
        Arraste um cartão entre as colunas, ou toque nele para mudar ou excluir. O dia se arruma nos blocos de Hoje.
      </p>

      {editando && (
        <FolhaDaTarefa
          key={
            'id' in editando ? editando.id : `nova-${editando.coluna}-${editando.objetivo_id}-${editando.projeto_id}`
          }
          inicio={inicio}
          fim={fim}
          tarefa={'id' in editando ? editando : null}
          colunaInicial={'id' in editando ? colunaDa(editando, inicio, fim) : editando.coluna}
          objetivoInicial={'id' in editando ? editando.objetivo_id : (editando.objetivo_id ?? null)}
          projetoInicial={'id' in editando ? editando.projeto_id : (editando.projeto_id ?? null)}
          objetivos={objetivos}
          projetos={projetos.dados ?? []}
          areas={areas}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null)
            recarregar()
          }}
        />
      )}
    </div>
  )
}

// Ao começar a sprint, os objetivos do ciclo ficam à vista: o que farei nesta
// sprint para chegar neles?
function ObjetivosDoCiclo({
  ciclo,
  objetivos,
  areas,
  tarefas,
  abertoNoInicio,
  aoCriarTarefa,
  ir,
}: {
  ciclo: CicloDaSemana | null
  objetivos: Objetivo[]
  areas: AreaCurta[]
  tarefas: Tarefa[]
  abertoNoInicio: boolean
  aoCriarTarefa: (objetivoId: number) => void
  ir: Ir
}) {
  const nomeDaArea = (id: number) => areas.find((a) => a.id === id)?.nome ?? ''
  if (!ciclo)
    return (
      <p className="vazio pequeno">
        Não há ciclo em andamento, então não há objetivos para lembrar.{' '}
        <button type="button" className="link" onClick={() => ir({ tela: 'plano' })}>
          Abrir um ciclo
        </button>
      </p>
    )

  return (
    <details className="visao-norte objetivos-lembrados" open={abertoNoInicio}>
      <summary>
        <span className="titulo-bloco com-icone">
          <Icone nome="objetivo" tamanho={18} />
          Objetivos do ciclo
        </span>
        <small>
          {ciclo.nome} · {objetivos.length} {objetivos.length === 1 ? 'objetivo' : 'objetivos'}
        </small>
      </summary>
      {ciclo.unica_coisa && (
        <section className="unica-coisa">
          <p className="rotulo-ambar">
            <i aria-hidden="true" />A única coisa do ciclo
          </p>
          <p className="texto-da-unica-coisa">{ciclo.unica_coisa}</p>
        </section>
      )}
      {objetivos.length === 0 ? (
        <p className="ajuda">O ciclo ainda não tem objetivos.</p>
      ) : (
        <ul className="lista-de-visoes">
          {objetivos.map((o) => {
            const daSemana = tarefas.filter((t) => t.objetivo_id === o.id)
            return (
              <li key={o.id} className="visao-da-area">
                <p className="nome-da-area">
                  <i className="ponto-da-area" style={{ background: corDaArea(nomeDaArea(o.area_id)) }} />
                  {o.titulo}
                </p>
                <p className="texto-da-visao">
                  {[o.pronto_quando && `Acaba quando: ${o.pronto_quando}`, o.minimo && `Semana ruim: ${o.minimo}`]
                    .filter(Boolean)
                    .join('\n')}
                </p>
                <p className="ajuda">
                  {daSemana.length === 0
                    ? 'Nada nesta sprint ainda. '
                    : `${daSemana.length} ${daSemana.length === 1 ? 'tarefa' : 'tarefas'} nesta sprint. `}
                  <button type="button" className="link" onClick={() => aoCriarTarefa(o.id)}>
                    + tarefa
                  </button>
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </details>
  )
}

function IntencaoDaSemana({ inicio }: { inicio: string }) {
  const semana = useConsulta<SemanaLinha | null>(
    () => supabase.from('semana').select('intencao, revisao').eq('inicio', inicio).maybeSingle(),
    [inicio],
  )
  if (!semana.carregou) return null
  return <FormDaSemana inicio={inicio} inicial={semana.dados} />
}

function FormDaSemana({ inicio, inicial }: { inicio: string; inicial: SemanaLinha | null }) {
  const [intencao, setIntencao] = useState(inicial?.intencao ?? '')
  const [revisao, setRevisao] = useState(inicial?.revisao ?? '')
  const [aviso, setAviso] = useState<string | null>(null)

  async function salvar(e?: FormEvent) {
    e?.preventDefault()
    if ((intencao.trim() || null) === inicial?.intencao && (revisao.trim() || null) === inicial?.revisao) return
    const { error } = await supabase
      .from('semana')
      .upsert({ inicio, intencao: intencao.trim() || null, revisao: revisao.trim() || null }, { onConflict: 'inicio' })
    setAviso(error ? 'Não foi possível salvar a sprint.' : 'Salvo.')
  }

  return (
    <form className="intencao-da-semana" onSubmit={salvar}>
      <label>
        Intenção: o que importa nesta sprint
        <textarea rows={2} value={intencao} onChange={(e) => setIntencao(e.target.value)} onBlur={() => salvar()} />
      </label>
      <label>
        Revisão: o que funcionou e o que muda na próxima
        <textarea rows={2} value={revisao} onChange={(e) => setRevisao(e.target.value)} onBlur={() => salvar()} />
      </label>
      {aviso && <p className="ajuda">{aviso}</p>}
    </form>
  )
}

function NovaNaColuna({
  inicio,
  coluna,
  contexto,
  aoCriar,
  aoErrar,
}: {
  inicio: string
  coluna: Coluna
  contexto: Contexto
  aoCriar: () => void
  aoErrar: (erro: string | null) => void
}) {
  const [titulo, setTitulo] = useState('')

  async function criar(e: FormEvent) {
    e.preventDefault()
    if (!titulo.trim()) return
    const { error } = await supabase.from('tarefa').insert({
      titulo: titulo.trim(),
      estado: 'aberta',
      semana: coluna === 'backlog' ? null : inicio,
      em_andamento: coluna === 'fazendo',
      em_revisao: coluna === 'revisao',
      contexto,
    })
    aoErrar(error ? textoDoErro(error, 'Não foi possível criar a tarefa.') : null)
    if (!error) setTitulo('')
    aoCriar()
  }

  return (
    <form className="nova-na-coluna" onSubmit={criar}>
      <input
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        placeholder="+ nova tarefa"
        aria-label={`Nova tarefa em ${COLUNAS.find((c) => c.id === coluna)?.nome}`}
      />
    </form>
  )
}

export function FolhaDaTarefa({
  inicio,
  fim = somarDias(inicio, 6),
  tarefa,
  colunaInicial,
  objetivoInicial,
  projetoInicial = null,
  objetivos,
  projetos,
  areas,
  aoFechar,
  aoSalvar,
}: {
  inicio: string
  fim?: string
  tarefa: Tarefa | null
  colunaInicial: Coluna
  objetivoInicial: number | null
  projetoInicial?: number | null
  objetivos: Objetivo[]
  projetos: ProjetoCurto[]
  areas: AreaCurta[]
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const [titulo, setTitulo] = useState(tarefa?.titulo ?? '')
  const [detalhe, setDetalhe] = useState(tarefa?.detalhe ?? '')
  const [coluna, setColuna] = useState<Coluna>(colunaInicial)
  const [objetivoId, setObjetivoId] = useState<number | null>(objetivoInicial)
  const [projetoId, setProjetoId] = useState<number | null>(tarefa?.projeto_id ?? projetoInicial)
  const [areaId, setAreaId] = useState<number | null>(tarefa?.area_id ?? null)
  const [prioridade, setPrioridade] = useState<Prioridade | null>(tarefa?.prioridade ?? null)
  // Sem área, a tarefa diz em que quadro fica. Nova (ou vinda da entrada)
  // começa no que está à vista.
  const contextoAtual = useContexto()
  const [contexto, setContexto] = useState<Contexto>(
    tarefa && tarefa.estado !== 'entrada' ? tarefa.contexto : contextoAtual,
  )
  const [erro, setErro] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const contextoDaArea = (id: number) => areas.find((a) => a.id === id)?.contexto ?? 'pessoal'
  const nomeDoProjeto = (p: ProjetoCurto) => (p.cliente ? `${p.cliente} · ${p.nome}` : p.nome)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!titulo.trim()) return setErro('Escreva a tarefa.')
    const naSemana = coluna !== 'backlog'
    const dados = {
      titulo: titulo.trim(),
      detalhe: detalhe.trim() || null,
      objetivo_id: projetoId ? null : objetivoId,
      projeto_id: projetoId,
      area_id: objetivoId || projetoId ? null : areaId,
      semana: naSemana ? inicio : null,
      dia: null,
      em_andamento: coluna === 'fazendo',
      em_revisao: coluna === 'revisao',
      estado: coluna === 'feito' ? 'feita' : 'aberta',
      prioridade,
      contexto,
    }
    const { error } = tarefa
      ? await supabase.from('tarefa').update(dados).eq('id', tarefa.id)
      : await supabase.from('tarefa').insert(dados)
    if (error) return setErro(textoDoErro(error, 'Não foi possível salvar a tarefa.'))
    aoSalvar()
  }

  async function excluir() {
    if (!tarefa) return
    const { error } = await supabase.from('tarefa').delete().eq('id', tarefa.id)
    if (error) return setErro('Não foi possível excluir a tarefa.')
    aoSalvar()
  }

  return (
    <Folha
      titulo={tarefa ? 'Tarefa' : 'Nova tarefa'}
      subtitulo={`Sprint de ${intervaloDaSemana(inicio, fim)}`}
      aoFechar={aoFechar}
    >
      <form onSubmit={salvar}>
        <label>
          Tarefa
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} autoFocus={!tarefa} />
        </label>
        <div className="segmentos colunas-da-tarefa" role="radiogroup" aria-label="Coluna">
          {COLUNAS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={coluna === c.id}
              className={coluna === c.id ? 'ativo' : undefined}
              title={c.ajuda}
              onClick={() => setColuna(c.id)}
            >
              {c.curto}
            </button>
          ))}
        </div>
        <div className="campo-com-rotulo">
          <span className="rotulo">Prioridade</span>
          <EscolherPrioridade valor={prioridade} aoMudar={setPrioridade} />
        </div>
        <label>
          Projeto
          <select
            value={projetoId ?? ''}
            onChange={(e) => setProjetoId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Sem projeto</option>
            {emGrupos(projetos, (p) => contextoDaArea(p.area_id), contextoAtual).map((g) => (
              <optgroup key={g.contexto} label={g.nome}>
                {g.itens.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nomeDoProjeto(p)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {projetoId === null && objetivos.length > 0 && (
          <label>
            Objetivo do ciclo (sem projeto)
            <select
              value={objetivoId ?? ''}
              onChange={(e) => setObjetivoId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Nenhum</option>
              {objetivos.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.titulo}
                </option>
              ))}
            </select>
          </label>
        )}
        {objetivoId === null && projetoId === null && (
          <label>
            Área
            <select value={areaId ?? ''} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Sem área</option>
              {emGrupos(areas, (a) => a.contexto, contextoAtual).map((g) => (
                <optgroup key={g.contexto} label={g.nome}>
                  {g.itens.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
        {objetivoId === null && projetoId === null && areaId === null && (
          <div className="campo-com-rotulo">
            <span className="rotulo">Quadro</span>
            <div className="segmentos" role="radiogroup" aria-label="Quadro da tarefa sem área">
              {CONTEXTOS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={contexto === c.id}
                  className={contexto === c.id ? 'ativo' : undefined}
                  onClick={() => setContexto(c.id)}
                >
                  {c.nome}
                </button>
              ))}
            </div>
          </div>
        )}
        <label>
          Detalhe
          <textarea rows={2} value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
        </label>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="acoes">
          {tarefa &&
            (excluindo ? (
              <button type="button" className="perigo" onClick={excluir}>
                Excluir de vez
              </button>
            ) : (
              <button type="button" onClick={() => setExcluindo(true)}>
                Excluir
              </button>
            ))}
          <button type="submit" className="principal">
            Salvar
          </button>
        </div>
      </form>
    </Folha>
  )
}
