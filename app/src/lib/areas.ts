import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import type { NomeDoIcone } from '../componentes/Icones'

// O ícone e a cor de cada área da vida, editáveis na página da área. Ligam
// tarefas, notas, hábitos e sessões; sempre acompanham o nome da área.
// Ficam guardados aqui, carregados uma vez ao entrar (App) e de novo quando
// uma área muda, para que corDaArea(nome) sirva em qualquer tela.

export const SEM_COR = '#8a9099'

// As opções da página da área.
export const CORES_DE_AREA = [
  '#3a6ea5',
  '#6d55b3',
  '#2f8a5f',
  '#9c7a12',
  '#c0573e',
  '#9b4f7b',
  '#2c8c99',
  '#5b6f2e',
  '#b8642a',
  '#4f5d6e',
]
export const ICONES_DE_AREA: NomeDoIcone[] = [
  'trabalho',
  'livro',
  'coracao',
  'halter',
  'moeda',
  'pessoas',
  'casa',
  'cruz',
  'estrela',
  'chama',
  'folha',
  'musica',
  'jogo',
  'aviao',
  'alvo',
]

type Visual = { cor: string | null; icone: string | null }
let visuais = new Map<string, Visual>()
// As áreas em foco no ciclo, para o pé do menu lateral.
let emFoco: { id: number; nome: string }[] = []
let versao = 0
const avisos = new Set<() => void>()

export async function carregarVisualDasAreas() {
  const { data, error } = await supabase
    .from('area')
    .select('id, nome, cor, icone, modo')
    .eq('tipo', 'vida')
    .order('ordem')
  if (error || !data) return
  visuais = new Map(data.map((a) => [a.nome as string, { cor: a.cor, icone: a.icone }]))
  emFoco = data.filter((a) => a.modo === 'foco').map((a) => ({ id: a.id as number, nome: a.nome as string }))
  versao++
  avisos.forEach((a) => a())
}

// App usa para redesenhar as telas quando as cores chegam ou mudam.
export function useVisualDasAreas() {
  return useSyncExternalStore(
    (aviso) => {
      avisos.add(aviso)
      return () => {
        avisos.delete(aviso)
      }
    },
    () => versao,
  )
}

export const corDaArea = (nome: string | null | undefined): string => (nome && visuais.get(nome)?.cor) || SEM_COR

const ehIcone = (x: string | null | undefined): x is NomeDoIcone => !!x && ICONES_DE_AREA.includes(x as NomeDoIcone)

export const iconeDaArea = (nome: string | null | undefined): NomeDoIcone | null => {
  const i = nome ? visuais.get(nome)?.icone : null
  return ehIcone(i) ? i : null
}

export function areasEmFoco() {
  return emFoco
}
