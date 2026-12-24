// A marca do app: um alvo com o centro em âmbar (a única coisa do dia, no meio de tudo).
export function Marca({ tamanho = 28 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 72 72" aria-hidden="true" className="simbolo-da-marca">
      <rect width="72" height="72" rx="20" fill="#1f5c6b" />
      <circle cx="36" cy="36" r="17" fill="none" stroke="#f5f4f0" strokeWidth="6" />
      <circle cx="36" cy="36" r="7" fill="#e9a23b" />
    </svg>
  )
}
