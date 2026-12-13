import { useSyncExternalStore } from 'react'

// Profissional (Carreira e Estudos, no expediente) ou pessoal. O quadro da
// sprint e o de projetos mostram um contexto por vez; a escolha fica no
// aparelho e vale para todas as telas.

export type Contexto = 'profissional' | 'pessoal'

export const CONTEXTOS: { id: Contexto; nome: string }[] = [
  { id: 'profissional', nome: 'Profissional' },
  { id: 'pessoal', nome: 'Pessoal' },
]

export const NOME_DO_CONTEXTO: Record<Contexto, string> = { profissional: 'Profissional', pessoal: 'Pessoal' }

// Os limites de cada contexto (parametro.chave).
export const LIMITE_DO_FAZENDO: Record<Contexto, string> = {
  profissional: 'fazendo_profissional_max',
  pessoal: 'fazendo_pessoal_max',
}

const CHAVE = 'quadro.contexto'
const avisos = new Set<() => void>()

function ler(): Contexto {
  try {
    return localStorage.getItem(CHAVE) === 'pessoal' ? 'pessoal' : 'profissional'
  } catch {
    return 'profissional'
  }
}

function assinar(aviso: () => void) {
  avisos.add(aviso)
  return () => {
    avisos.delete(aviso)
  }
}

export function mudarContexto(c: Contexto) {
  try {
    localStorage.setItem(CHAVE, c)
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  avisos.forEach((a) => a())
}

export function useContexto(): Contexto {
  return useSyncExternalStore(assinar, ler)
}

// Os itens em dois grupos, o contexto atual primeiro (para listas de escolha).
export function emGrupos<T>(itens: T[], contextoDe: (x: T) => Contexto, atual: Contexto) {
  const ordem: Contexto[] = atual === 'pessoal' ? ['pessoal', 'profissional'] : ['profissional', 'pessoal']
  return ordem
    .map((c) => ({ contexto: c, nome: NOME_DO_CONTEXTO[c], itens: itens.filter((x) => contextoDe(x) === c) }))
    .filter((g) => g.itens.length > 0)
}
