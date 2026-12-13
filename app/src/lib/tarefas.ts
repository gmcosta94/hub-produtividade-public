import type { Contexto } from './contexto'
import type { Prioridade } from './prioridade'

export type Tarefa = {
  id: number
  titulo: string
  detalhe: string | null
  estado: 'entrada' | 'aberta' | 'feita' | 'descartada'
  area_id: number | null
  area: string | null
  projeto_id: number | null
  projeto: string | null
  dia: string | null
  semana: string | null
  objetivo_id: number | null
  objetivo: string | null
  em_andamento: boolean
  cliente: string | null
  em_revisao: boolean
  prioridade: Prioridade | null
  contexto: Contexto
}

export type Coluna = 'backlog' | 'afazer' | 'fazendo' | 'revisao' | 'feito'

export const CAMPOS_DA_TAREFA =
  'id, titulo, detalhe, estado, area_id, area, projeto_id, projeto, dia, semana, objetivo_id, objetivo, em_andamento, cliente, em_revisao, prioridade, contexto'

// A coluna do quadro sai do estado da tarefa e da sprint que se está olhando.
export function colunaDa(t: Tarefa, inicio: string, fim: string = inicio): Coluna {
  if (t.estado === 'feita') return 'feito'
  if (!t.semana || t.semana < inicio || t.semana > fim) return 'backlog'
  if (t.em_revisao) return 'revisao'
  return t.em_andamento ? 'fazendo' : 'afazer'
}
