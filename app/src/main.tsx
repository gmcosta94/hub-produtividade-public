import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/bricolage-grotesque'
import './index.css'
import App from './App.tsx'
import { ErroDoApp } from './componentes/ErroDoApp'
import { manterAtualizado } from './lib/atualizacao'

manterAtualizado()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErroDoApp>
      <App />
    </ErroDoApp>
  </StrictMode>,
)

// O código abriu: a rede de segurança do index.html não precisa agir.
window.appAbriu = true
sessionStorage.removeItem('hub.recuperou')
