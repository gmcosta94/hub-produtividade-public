import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { supabase } from '../lib/supabase'
import { hoje, inicioDaSemana, somarDias } from '../lib/datas'
import { duracao, hora } from '../lib/formato'
import { textoDoErro, useConsulta, type Area } from '../lib/dados'
import { useSprint } from '../lib/sprint'
import { corDaArea } from '../lib/areas'
import { nomeDaPrioridade, porPrioridade, type Prioridade } from '../lib/prioridade'
import { ChipDePrioridade } from '../componentes/Prioridade'
import { Folha } from '../componentes/Folha'
import { Icone } from '../componentes/Icones'

type Bloco = {
  id: number
  inicio: string
  fim: string
  duracao_min: number
  titulo: string
  tarefa_id: number | null
  tarefa: string | null
  tarefa_estado: string | null
  tarefa_prioridade: Prioridade | null
  area_id: number | null
  area: string | null
}
type BlocoSalvo = { inicio: string; fim: string; titulo: string }
type PlanoDoDia = { plano_em: string | null; plano_inicial: BlocoSalvo[] | null; replanejado_em: string | null }
type Candidata = {
  id: number
  titulo: string
  em_andamento: boolean
  em_revisao: boolean
  prioridade: Prioridade | null
  projeto: string | null
  area: string | null
}
type Rascunho = {
  id?: number
  inicio: string
  fim: string
  titulo: string
  tarefa_id: number | null
  area_id: number | null
}
// Um bloco sendo arrastado: pelo corpo (mover) ou pela borda de baixo (esticar).
type Arrasto = {
  id: number
  modo: 'mover' | 'esticar'
  y0: number
  inicio0: number
  fim0: number
  delta: number
  ativo: boolean
  moveu: boolean
}
// A posição nova de um bloco solto, mostrada até o banco devolver a lista.
type Ajuste = { base: Bloco[] | null; id: number; inicio: number; fim: number }

const DURACOES = [30, 60, 90, 120, 180]
const ALTURA_DA_HORA = 48
const PASSO = 15
const COMECO_PADRAO = 9
const FIM_PADRAO = 20
const ULTIMO_MINUTO = 23 * 60 + 59
const SEGURAR_MS = 350

const hhmm = (t: string) => t.slice(0, 5)
const emMinutos = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
const deMinutos = (m: number) => {
  const limitado = Math.max(0, Math.min(m, ULTIMO_MINUTO))
  return `${String(Math.floor(limitado / 60)).padStart(2, '0')}:${String(limitado % 60).padStart(2, '0')}`
}
const minutosAgora = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

// Blocos que se cruzam dividem a largura: cada um ganha uma faixa.
function emFaixas(itens: { id: number; inicio: number; fim: number }[]) {
  const res = new Map<number, { faixa: number; faixas: number }>()
  const ordenados = [...itens].sort((a, b) => a.inicio - b.inicio || a.fim - b.fim)
  let grupo: { id: number; fim: number; faixa: number }[] = []
  let fimDoGrupo = -1
  const fechar = () => {
    const faixas = Math.max(0, ...grupo.map((g) => g.faixa)) + 1
    for (const g of grupo) res.set(g.id, { faixa: g.faixa, faixas })
  }
  for (const b of ordenados) {
    if (b.inicio >= fimDoGrupo) {
      fechar()
      grupo = []
      fimDoGrupo = -1
    }
    const ocupadas = grupo.filter((g) => g.fim > b.inicio).map((g) => g.faixa)
    let faixa = 0
    while (ocupadas.includes(faixa)) faixa++
    grupo.push({ id: b.id, fim: b.fim, faixa })
    fimDoGrupo = Math.max(fimDoGrupo, b.fim)
  }
  fechar()
  return res
}

// Time-blocking: o dia como uma folha de horários, das 9h às 20h (ou mais, se
// algum bloco passar disso). Toque no vazio cria, arrastar move, a borda de
// baixo muda a duração. A primeira versão fica guardada quando o plano é dado
// como pronto, para comparar no fim do dia.
export function BlocosDoDia({
  areas,
  versao = 0,
  aoMudarTarefa,
}: {
  areas: Area[]
  versao?: number
  aoMudarTarefa?: () => void
}) {
  const [qual, setQual] = useState<'hoje' | 'amanha'>('hoje')
  const data = qual === 'hoje' ? hoje() : somarDias(hoje(), 1)
  const blocos = useConsulta<Bloco[]>(
    () =>
      supabase
        .from('v_bloco')
        .select(
          'id, inicio, fim, duracao_min, titulo, tarefa_id, tarefa, tarefa_estado, tarefa_prioridade, area_id, area',
        )
        .eq('data', data)
        .order('inicio')
        .order('id'),
    [data, versao],
  )
  const plano = useConsulta<PlanoDoDia | null>(
    () => supabase.from('dia').select('plano_em, plano_inicial, replanejado_em').eq('data', data).maybeSingle(),
    [data],
  )
  const sprintDoDia = useSprint(data)
  const candidatas = useConsulta<Candidata[]>(
    () =>
      supabase
        .from('v_tarefa')
        .select('id, titulo, em_andamento, em_revisao, prioridade, projeto, area')
        .eq('estado', 'aberta')
        .eq('semana', sprintDoDia.dados?.inicio ?? inicioDaSemana(data))
        .order('criado_em'),
    [data, versao, sprintDoDia.dados?.inicio],
  )
  // Quantos blocos a semana base tem para este dia da semana (no ciclo do dia).
  const daBase = useConsulta<{ id: number }[]>(
    () =>
      supabase
        .from('semana_base_bloco')
        .select('id, ciclo!inner(id)')
        .eq('dia', new Date(`${data}T12:00:00`).getDay())
        .lte('ciclo.inicio', data)
        .gte('ciclo.fim', data)
        .is('ciclo.encerrado_em', null),
    [data],
  )
  const [editando, setEditando] = useState<Rascunho | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [agora, setAgora] = useState(minutosAgora)
  const [arrasto, setArrasto] = useState<Arrasto | null>(null)
  const [ajuste, setAjuste] = useState<Ajuste | null>(null)
  const [fantasma, setFantasma] = useState<number | null>(null)
  const arrastoRef = useRef<Arrasto | null>(null)
  const segurar = useRef<number | undefined>(undefined)
  const coluna = useRef<HTMLDivElement>(null)

  // A linha de "agora" anda sozinha.
  useEffect(() => {
    const t = window.setInterval(() => setAgora(minutosAgora()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  // No celular, depois de segurar o bloco, o dedo arrasta o bloco e não a página.
  useEffect(() => {
    const el = coluna.current
    if (!el) return
    const travar = (ev: TouchEvent) => {
      if (arrastoRef.current?.ativo) ev.preventDefault()
    }
    el.addEventListener('touchmove', travar, { passive: false })
    return () => el.removeEventListener('touchmove', travar)
  }, [])

  const lista = blocos.dados ?? []
  const ehHoje = data === hoje()
  const pd = plano.dados

  // Onde cada bloco está agora: com o arrasto em curso ou a última soltura.
  function posicao(b: Bloco) {
    let inicio = emMinutos(b.inicio)
    let fim = emMinutos(b.fim)
    if (ajuste && ajuste.base === blocos.dados && ajuste.id === b.id) return { inicio: ajuste.inicio, fim: ajuste.fim }
    if (arrasto?.id === b.id && arrasto.ativo) {
      const novo = soltar(arrasto)
      inicio = novo.inicio
      fim = novo.fim
    }
    return { inicio, fim }
  }
  const posicoes = new Map(lista.map((b) => [b.id, posicao(b)]))
  const faixas = emFaixas(lista.map((b) => ({ id: b.id, ...posicoes.get(b.id)! })))

  const comeco = Math.min(COMECO_PADRAO, ...[...posicoes.values()].map((p) => Math.floor(p.inicio / 60)))
  const termino = Math.max(FIM_PADRAO, ...[...posicoes.values()].map((p) => Math.ceil(p.fim / 60)))
  const horas = Array.from({ length: termino - comeco + 1 }, (_, i) => comeco + i)
  const altura = (termino - comeco) * ALTURA_DA_HORA
  const yDe = (minutos: number) => ((minutos - comeco * 60) / 60) * ALTURA_DA_HORA
  const totalPlanejado = lista.reduce((s, b) => s + b.duracao_min, 0)

  function recarregar() {
    blocos.recarregar()
    plano.recarregar()
  }

  function abrir(b: Bloco) {
    setEditando({
      id: b.id,
      inicio: hhmm(b.inicio),
      fim: hhmm(b.fim),
      titulo: b.tarefa && b.titulo === b.tarefa ? '' : b.titulo,
      tarefa_id: b.tarefa_id,
      area_id: b.area_id,
    })
  }

  // Um bloco novo começa no horário tocado e dura 1h, sem invadir o seguinte.
  function novo(inicio: number) {
    const seguinte = Math.min(...lista.map((b) => posicoes.get(b.id)!.inicio).filter((i) => i > inicio), ULTIMO_MINUTO)
    const fim = seguinte - inicio >= 30 ? Math.min(inicio + 60, seguinte) : inicio + 60
    setEditando({ inicio: deMinutos(inicio), fim: deMinutos(fim), titulo: '', tarefa_id: null, area_id: null })
  }

  function minutoNoPonto(clientY: number, passo: number) {
    const el = coluna.current
    if (!el) return null
    const y = clientY - el.getBoundingClientRect().top
    const m = comeco * 60 + Math.floor(((y / ALTURA_DA_HORA) * 60) / passo) * passo
    return Math.max(0, Math.min(m, 23 * 60 + 30))
  }

  function soltar(a: Arrasto) {
    const duracaoDoBloco = a.fim0 - a.inicio0
    if (a.modo === 'esticar') {
      return { inicio: a.inicio0, fim: Math.max(a.inicio0 + PASSO, Math.min(a.fim0 + a.delta, ULTIMO_MINUTO)) }
    }
    const inicio = Math.max(0, Math.min(a.inicio0 + a.delta, ULTIMO_MINUTO - duracaoDoBloco))
    return { inicio, fim: inicio + duracaoDoBloco }
  }

  function apertar(e: PointerEvent, b: Bloco, modo: Arrasto['modo']) {
    if (e.button !== 0) return
    e.stopPropagation()
    window.clearTimeout(segurar.current)
    const toque = e.pointerType === 'touch'
    const a: Arrasto = {
      id: b.id,
      modo,
      y0: e.clientY,
      inicio0: emMinutos(b.inicio),
      fim0: emMinutos(b.fim),
      delta: 0,
      ativo: !toque || modo === 'esticar',
      moveu: false,
    }
    arrastoRef.current = a
    if (!toque) e.currentTarget.setPointerCapture(e.pointerId)
    // No toque, o bloco só sai do lugar depois de segurado; antes disso o dedo rola a página.
    if (!a.ativo) {
      segurar.current = window.setTimeout(() => {
        if (!arrastoRef.current) return
        arrastoRef.current = { ...arrastoRef.current, ativo: true }
        setArrasto(arrastoRef.current)
        navigator.vibrate?.(10)
      }, SEGURAR_MS)
    } else {
      setArrasto(a)
    }
  }

  function mover(e: PointerEvent) {
    const a = arrastoRef.current
    if (!a) return
    const dy = e.clientY - a.y0
    if (!a.ativo) {
      if (Math.abs(dy) > 8) cancelar()
      return
    }
    const delta = Math.round(((dy / ALTURA_DA_HORA) * 60) / PASSO) * PASSO
    const moveu = a.moveu || Math.abs(dy) > 4
    if (delta !== a.delta || moveu !== a.moveu) {
      arrastoRef.current = { ...a, delta, moveu }
      setArrasto(arrastoRef.current)
    }
  }

  function cancelar() {
    window.clearTimeout(segurar.current)
    arrastoRef.current = null
    setArrasto(null)
  }

  async function largar(b: Bloco) {
    const a = arrastoRef.current
    cancelar()
    if (!a) return
    if (!a.moveu) return abrir(b)
    const { inicio, fim } = soltar(a)
    if (inicio === a.inicio0 && fim === a.fim0) return
    setAjuste({ base: blocos.dados, id: b.id, inicio, fim })
    const { error } = await supabase
      .from('bloco')
      .update({ inicio: deMinutos(inicio), fim: deMinutos(fim) })
      .eq('id', b.id)
    if (error) {
      setAjuste(null)
      setErro(textoDoErro(error, 'Não foi possível mover o bloco.'))
    } else {
      setErro(null)
    }
    recarregar()
  }

  async function daSemanaBase() {
    const { error } = await supabase.rpc('blocos_da_semana_base', { p_data: data })
    setErro(error ? textoDoErro(error, 'Não foi possível trazer a semana base.') : null)
    recarregar()
  }

  async function planoPronto() {
    const { error } = await supabase.rpc('fechar_plano_do_dia', { p_data: data })
    setErro(error ? textoDoErro(error, 'Não foi possível guardar o plano.') : null)
    plano.recarregar()
  }

  async function marcarTarefa(b: Bloco) {
    if (!b.tarefa_id) return
    const feita = b.tarefa_estado === 'feita'
    const { error } = await supabase
      .from('tarefa')
      .update({ estado: feita ? 'aberta' : 'feita' })
      .eq('id', b.tarefa_id)
    setErro(error ? textoDoErro(error, 'Não foi possível mudar a tarefa.') : null)
    blocos.recarregar()
    aoMudarTarefa?.()
  }

  const nBase = (daBase.dados ?? []).length

  return (
    <section className="bloco blocos-do-dia">
      <div className="cabeca-dos-blocos">
        <h2 className="titulo-bloco com-icone">
          <Icone nome="relogio" tamanho={18} />
          <span>Blocos do dia</span>
        </h2>
        <div className="segmentos pequenos" role="tablist" aria-label="Qual dia">
          {(['hoje', 'amanha'] as const).map((q) => (
            <button
              key={q}
              type="button"
              role="tab"
              aria-selected={qual === q}
              className={qual === q ? 'ativo' : undefined}
              onClick={() => {
                setQual(q)
                setErro(null)
              }}
            >
              {q === 'hoje' ? 'Hoje' : 'Amanhã'}
            </button>
          ))}
        </div>
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {blocos.carregou && lista.length === 0 && nBase > 0 && (
        <button type="button" className="botao pequeno da-semana-base" onClick={daSemanaBase}>
          Começar pela semana base ({nBase} {nBase === 1 ? 'bloco' : 'blocos'})
        </button>
      )}

      <div className={arrasto?.ativo ? 'grade-do-dia arrastando' : 'grade-do-dia'}>
        <div className="regua-do-dia" style={{ height: altura }} aria-hidden="true">
          {horas.map((h) => (
            <span key={h} style={{ top: (h - comeco) * ALTURA_DA_HORA }}>
              {String(h).padStart(2, '0')}h
            </span>
          ))}
        </div>
        <div
          ref={coluna}
          className="coluna-dos-blocos"
          style={{ height: altura }}
          onClick={(e) => {
            if (e.target !== e.currentTarget) return
            const m = minutoNoPonto(e.clientY, 30)
            if (m !== null) novo(m)
          }}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse' || arrastoRef.current) return
            setFantasma(e.target === e.currentTarget ? minutoNoPonto(e.clientY, 30) : null)
          }}
          onPointerLeave={() => setFantasma(null)}
        >
          {horas.slice(1, -1).map((h) => (
            <i key={h} className="linha-da-hora" style={{ top: (h - comeco) * ALTURA_DA_HORA }} />
          ))}

          {fantasma !== null && !arrasto && (
            <span className="fantasma" style={{ top: yDe(fantasma), height: ALTURA_DA_HORA - 4 }} aria-hidden="true">
              + {deMinutos(fantasma)}
            </span>
          )}

          {lista.map((b) => {
            const p = posicoes.get(b.id)!
            const f = faixas.get(b.id) ?? { faixa: 0, faixas: 1 }
            const alturaDoBloco = ((p.fim - p.inicio) / 60) * ALTURA_DA_HORA
            const feita = b.tarefa_estado === 'feita'
            const estado =
              ehHoje && agora >= p.fim ? ' passado' : ehHoje && agora >= p.inicio && agora < p.fim ? ' agora' : ''
            const curto = alturaDoBloco < 40
            return (
              <div
                key={b.id}
                role="button"
                tabIndex={0}
                className={`bloco-na-grade${estado}${curto ? ' curto' : ''}${arrasto?.id === b.id && arrasto.ativo ? ' pego' : ''}`}
                style={
                  {
                    top: yDe(p.inicio) + 1,
                    height: Math.max(alturaDoBloco - 2, 18),
                    left: `calc(${(f.faixa / f.faixas) * 100}% + 2px)`,
                    width: `calc(${100 / f.faixas}% - 4px)`,
                    '--cor-do-bloco': b.area ? corDaArea(b.area) : 'var(--anel)',
                  } as CSSProperties
                }
                aria-label={`${b.titulo}, das ${deMinutos(p.inicio)} às ${deMinutos(p.fim)}. Abrir`}
                onPointerDown={(e) => apertar(e, b, 'mover')}
                onPointerMove={mover}
                onPointerUp={() => largar(b)}
                onPointerCancel={cancelar}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e: KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    abrir(b)
                  }
                }}
              >
                <span className="conteudo-do-bloco">
                  <span className={feita ? 'nome-do-bloco riscado' : 'nome-do-bloco'}>
                    {b.tarefa_id && !feita && <ChipDePrioridade prioridade={b.tarefa_prioridade} />}
                    {b.titulo}
                  </span>
                  <small>
                    {deMinutos(p.inicio)}–{deMinutos(p.fim)}
                    {!curto && b.area && ` · ${b.area}`}
                  </small>
                </span>
                {b.tarefa_id && (
                  <button
                    type="button"
                    className={feita ? 'marcar-tarefa feita' : 'marcar-tarefa'}
                    aria-label={feita ? `Reabrir ${b.tarefa}` : `Concluir a tarefa ${b.tarefa}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerUp={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      void marcarTarefa(b)
                    }}
                  >
                    {feita && <Visto />}
                  </button>
                )}
                <span className="alca" aria-hidden="true" onPointerDown={(e) => apertar(e, b, 'esticar')} />
              </div>
            )
          })}

          {ehHoje && agora >= comeco * 60 && agora <= termino * 60 && (
            <i className="linha-do-agora" style={{ top: yDe(agora) }} aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="pe-dos-blocos">
        <p className="ajuda">
          {lista.length === 0 ? 'Toque num horário para criar um bloco.' : `${duracao(totalPlanejado)} em blocos`}
          {pd?.plano_em &&
            ` · plano pronto às ${hora(pd.plano_em)}${pd.replanejado_em ? `, replanejado às ${hora(pd.replanejado_em)}` : ''}`}
        </p>
        {lista.length > 0 && !pd?.plano_em && (
          <button
            type="button"
            className="botao pequeno principal"
            onClick={planoPronto}
            aria-describedby="dica-do-plano"
          >
            Plano pronto
          </button>
        )}
      </div>
      {lista.length > 0 && (
        <p className="ajuda pequena dica-do-plano" id="dica-do-plano">
          Arraste para mover ou pela borda de baixo para mudar a duração (no celular, segure antes).
          {!pd?.plano_em && ' Plano pronto guarda esta versão para comparar no fim do dia.'}
        </p>
      )}

      {pd?.replanejado_em && pd.plano_inicial && (
        <details className="plano-original">
          <summary>Ver o plano original ({hora(pd.plano_em!)})</summary>
          <ol>
            {pd.plano_inicial.map((b, i) => (
              <li key={i}>
                <span className="horario">
                  {b.inicio}–{b.fim}
                </span>
                {b.titulo}
              </li>
            ))}
          </ol>
        </details>
      )}

      {editando && (
        <FolhaDoBloco
          key={editando.id ?? `novo-${editando.inicio}`}
          data={data}
          rascunho={editando}
          candidatas={candidatas.dados ?? []}
          areas={areas}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null)
            recarregar()
          }}
        />
      )}
    </section>
  )
}

function FolhaDoBloco({
  data,
  rascunho,
  candidatas,
  areas,
  aoFechar,
  aoSalvar,
}: {
  data: string
  rascunho: Rascunho
  candidatas: Candidata[]
  areas: Area[]
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const [inicio, setInicio] = useState(rascunho.inicio)
  const [fim, setFim] = useState(rascunho.fim)
  const [titulo, setTitulo] = useState(rascunho.titulo)
  const [tarefaId, setTarefaId] = useState<number | null>(rascunho.tarefa_id)
  const [areaId, setAreaId] = useState<number | null>(rascunho.area_id)
  const [erro, setErro] = useState<string | null>(null)
  const minutos = emMinutos(fim) - emMinutos(inicio)

  // As tarefas da sprint, em grupos: as que estão andando, as que esperam e as
  // em revisão. Dentro, por prioridade.
  const grupos: { nome: string; itens: Candidata[] }[] = [
    { nome: 'Fazendo', itens: candidatas.filter((t) => t.em_andamento) },
    { nome: 'A fazer na sprint', itens: candidatas.filter((t) => !t.em_andamento && !t.em_revisao) },
    { nome: 'Em revisão', itens: candidatas.filter((t) => t.em_revisao) },
  ]
    .map((g) => ({ ...g, itens: [...g.itens].sort(porPrioridade) }))
    .filter((g) => g.itens.length > 0)
  const tarefa = candidatas.find((t) => t.id === tarefaId)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (minutos <= 0) return setErro('O bloco precisa terminar depois de começar.')
    const dados = { data, inicio, fim, titulo: titulo.trim(), tarefa_id: tarefaId, area_id: tarefaId ? null : areaId }
    const { error } = rascunho.id
      ? await supabase.from('bloco').update(dados).eq('id', rascunho.id)
      : await supabase.from('bloco').insert(dados)
    if (error) return setErro(textoDoErro(error, 'Não foi possível salvar o bloco.'))
    aoSalvar()
  }

  async function excluir() {
    if (!rascunho.id) return
    const { error } = await supabase.from('bloco').delete().eq('id', rascunho.id)
    if (error) return setErro('Não foi possível excluir o bloco.')
    aoSalvar()
  }

  return (
    <Folha
      titulo={rascunho.id ? 'Bloco' : 'Novo bloco'}
      subtitulo={data === hoje() ? 'Hoje' : 'Amanhã'}
      aoFechar={aoFechar}
    >
      <form onSubmit={salvar}>
        <div className="horario-do-bloco">
          <label>
            Começa
            <input type="time" step={300} value={inicio} required onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label>
            Termina
            <input type="time" step={300} value={fim} required onChange={(e) => setFim(e.target.value)} />
          </label>
        </div>
        <div className="duracoes" role="group" aria-label="Duração">
          {DURACOES.map((d) => (
            <button
              key={d}
              type="button"
              className={minutos === d ? 'chip-botao ativo' : 'chip-botao'}
              onClick={() => setFim(deMinutos(emMinutos(inicio) + d))}
            >
              {duracao(d)}
            </button>
          ))}
        </div>
        <label>
          Tarefa (opcional)
          <select value={tarefaId ?? ''} onChange={(e) => setTarefaId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Sem tarefa</option>
            {grupos.map((g) => (
              <optgroup key={g.nome} label={g.nome}>
                {g.itens.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.prioridade ? `${nomeDaPrioridade(t.prioridade)} · ` : ''}
                    {t.titulo}
                    {t.projeto ? ` (${t.projeto})` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
            {tarefaId !== null && !tarefa && <option value={tarefaId}>A tarefa ligada (fora desta semana)</option>}
          </select>
        </label>
        <label>
          Nome do bloco
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder={tarefa ? tarefa.titulo : 'Ex.: Trabalho focado, e-mails, almoço'}
            autoFocus={!rascunho.id}
          />
        </label>
        {tarefaId === null && (
          <label>
            Área
            <select value={areaId ?? ''} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Sem área</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        <div className="acoes">
          {rascunho.id && (
            <button type="button" className="excluir" onClick={excluir}>
              Excluir
            </button>
          )}
          <button type="button" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className="principal">
            Salvar
          </button>
        </div>
      </form>
    </Folha>
  )
}

function Visto() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  )
}
