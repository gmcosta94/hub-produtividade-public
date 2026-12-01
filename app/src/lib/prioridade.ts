// Prioridade da tarefa: opcional. Só ordena e sinaliza; não cobra nada.
export type Prioridade = 'alta' | 'media' | 'baixa'

export const PRIORIDADES: { id: Prioridade; nome: string }[] = [
  { id: 'alta', nome: 'Alta' },
  { id: 'media', nome: 'Média' },
  { id: 'baixa', nome: 'Baixa' },
]

export const nomeDaPrioridade = (p: Prioridade) => PRIORIDADES.find((x) => x.id === p)?.nome ?? p

// Alta, média, sem prioridade, baixa. A ordenação é estável: o resto da ordem fica.
const PESO: Record<Prioridade, number> = { alta: 0, media: 1, baixa: 3 }
export const pesoDaPrioridade = (p: Prioridade | null | undefined) => (p ? PESO[p] : 2)
export function porPrioridade<T extends { prioridade: Prioridade | null }>(a: T, b: T) {
  return pesoDaPrioridade(a.prioridade) - pesoDaPrioridade(b.prioridade)
}
