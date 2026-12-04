import { supabase } from './supabase'
import { useConsulta } from './dados'

// A sprint é o degrau entre o ciclo e o dia: 1 ou 2 semanas, escolhido no
// ciclo. Só o banco (sprint_de) diz onde ela começa e acaba.
export type Sprint = { inicio: string; fim: string; semanas: number }

export function useSprint(dia: string) {
  return useConsulta<Sprint>(() => supabase.rpc('sprint_de', { p_dia: dia }), [dia])
}
