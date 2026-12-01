import { nomeDaPrioridade, PRIORIDADES, type Prioridade } from '../lib/prioridade'

export function ChipDePrioridade({ prioridade }: { prioridade: Prioridade | null | undefined }) {
  if (!prioridade) return null
  return (
    <small
      className={`chip prioridade prioridade-${prioridade}`}
      title={`Prioridade ${nomeDaPrioridade(prioridade).toLowerCase()}`}
    >
      {nomeDaPrioridade(prioridade)}
    </small>
  )
}

// Sem · Alta · Média · Baixa
export function EscolherPrioridade({
  valor,
  aoMudar,
}: {
  valor: Prioridade | null
  aoMudar: (p: Prioridade | null) => void
}) {
  return (
    <div className="segmentos escolher-prioridade" role="radiogroup" aria-label="Prioridade">
      {[{ id: null, nome: 'Sem' }, ...PRIORIDADES].map((p) => (
        <button
          key={p.id ?? 'sem'}
          type="button"
          role="radio"
          aria-checked={valor === p.id}
          className={[valor === p.id && 'ativo', p.id && `prioridade-${p.id}`].filter(Boolean).join(' ') || undefined}
          onClick={() => aoMudar(p.id)}
        >
          {p.nome}
        </button>
      ))}
    </div>
  )
}
