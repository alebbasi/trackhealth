import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import App from '../src/App'
import { cliente, rede } from '../src/dados/api'
import '../src/estilo.css'
import { Logo } from '../src/ui/ilustracoes'
import { estado, iniciar, pedir } from './nuvem'

const TELAS = ['academia', 'casa', 'cardio', 'nutricao', 'ajustes']
const daUrl = () => { const h = location.hash.slice(1); return TELAS.includes(h) ? '/' + h : h === '' || h === 'inicio' ? '/' : null }

/** O endereço da página guarda só a tela aberta (#nutricao, #cardio...). */
function Endereco() {
  const { pathname } = useLocation(), ir = useNavigate()
  useEffect(() => { const h = '#' + (pathname.slice(1) || 'inicio'); if (location.hash !== h && (location.hash || pathname !== '/')) history.replaceState(null, '', h) }, [pathname])
  useEffect(() => { const f = () => { const p = daUrl(); if (p) ir(p) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [ir])
  return null
}
function Raiz() {
  const [fase, setFase] = useState<'abrindo' | 'pronto' | 'erro'>('abrindo'), [, redesenhar] = useState(0)
  useEffect(() => { abrir.then(() => setFase('pronto'), e => { console.error(e); setFase('erro') }); aoMudar = () => { redesenhar(n => n + 1); void cliente.invalidateQueries({ predicate: q => q.queryKey[0] !== 'busca' }) } }, [])
  if (fase !== 'pronto') return <div className="grid min-h-dvh place-items-center p-6 text-center"><div role="status"><Logo className="mx-auto size-16" />
    {fase === 'abrindo' ? <p className="mt-5 text-suave">Abrindo seus registros</p> : <><p className="mt-5 font-semibold">Não consegui abrir seus registros.</p><p className="mt-1 text-suave">Nada foi perdido. Confira a internet e abra esta página de novo.</p></>}</div></div>
  return <QueryClientProvider client={cliente}><MemoryRouter initialEntries={[daUrl() ?? '/']}>
    {!estado.guardando && <p role="status" className="bg-alerta-fundo px-4 py-2.5 text-center text-sm font-medium text-alerta">Os registros desta visita não estão sendo guardados. Entre na sua conta do Claude e recarregue a página.</p>}
    <Endereco /><App /></MemoryRouter></QueryClientProvider>
}
rede.fetch = (u, o) => pedir(String(u), o)
let aoMudar = () => {}
const abrir = iniciar(() => aoMudar())
createRoot(document.getElementById('root')!).render(<StrictMode><Raiz /></StrictMode>)
