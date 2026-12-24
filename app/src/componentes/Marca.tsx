// A marca do app, Munin: os dois corvos de Odin frente a frente. Munin (a
// memória, claro) é o app; Huginn (o pensamento, translúcido) é o assistente.
// O ponto âmbar entre eles é a única coisa do dia.
export function Marca({ tamanho = 28 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 72 72" aria-hidden="true" className="simbolo-da-marca">
      <rect width="72" height="72" rx="20" fill="#1f5c6b" />
      <path
        d="M8 46 C 8 30, 16 22, 24 22 C 28 22, 30 25, 31 28 L 34 33 L 29 34 C 28 40, 22 48, 8 52 Z"
        fill="#f5f4f0"
      />
      <path
        d="M64 46 C 64 30, 56 22, 48 22 C 44 22, 42 25, 41 28 L 38 33 L 43 34 C 44 40, 50 48, 64 52 Z"
        fill="#f5f4f0"
        fillOpacity="0.55"
      />
      <circle cx="36" cy="44" r="6" fill="#e9a23b" />
    </svg>
  )
}

// Huginn, o assistente: o corvo da direita da marca, sozinho, com o olho âmbar.
export function Huginn({ tamanho = 32 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 72 72" aria-hidden="true" className="avatar-huginn">
      <rect width="72" height="72" rx="36" fill="#1d2226" />
      <g transform="matrix(-1 0 0 1 72 0)">
        <path
          d="M14 50 C 14 30, 24 20, 36 20 C 42 20, 46 24, 48 28 L 60 34 L 47 37 C 45 44, 34 52, 14 56 Z"
          fill="#f5f4f0"
        />
        <circle cx="37" cy="29" r="3.6" fill="#e9a23b" />
      </g>
    </svg>
  )
}
