import { useQuery } from '@tanstack/react-query'
import { Bike, CloudOff, Droplets, Dumbbell, House, LayoutDashboard, Plus, RefreshCw, Settings, Utensils } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { litros } from '@shared/calculos'
import { inicioSemana } from '@shared/datas'
import { guarda } from './dados/ambiente'
import { cliente, ler, SemRede, useSincronia } from './dados/api'
import { DiaCtx, salvarAgua, useHoje, useResumo } from './dados/ganchos'
import Ajustes from './telas/Ajustes'
import Cardio from './telas/Cardio'
import Entrar from './telas/Entrar'
import Inicio from './telas/Inicio'
import Nutricao from './telas/Nutricao'
import Treino from './telas/Treino'
import { avisar, Avisos } from './ui/avisos'
import { Folha } from './ui/base'
import { Logo } from './ui/ilustracoes'

const MENU = [
  { para: '/', nome: 'Início', Ic: LayoutDashboard }, { para: '/academia', nome: 'Academia', Ic: Dumbbell }, { para: '/casa', nome: 'Em casa', Ic: House },
  { para: '/cardio', nome: 'Cardio', Ic: Bike }, { para: '/nutricao', nome: 'Nutrição', Ic: Utensils }, { para: '/ajustes', nome: 'Ajustes', Ic: Settings },
]

export default function App() {
  const acesso = useQuery({
    queryKey: ['acesso'], staleTime: 60_000, retry: false,
    queryFn: async () => {
      try {
        const r = await ler<{ configurado: boolean; logado: boolean }>('/acesso')
        if (r.logado) guarda.por('th.logado', '1'); else guarda.tirar('th.logado')
        return r
      } catch (e) {
        if (e instanceof SemRede && guarda.ler('th.logado')) return { configurado: true, logado: true }
        throw e
      }
    },
  })
  const hoje = useHoje(), [dia, setDia] = useState(hoje), [ultimo, setUltimo] = useState(hoje)
  if (ultimo !== hoje) { setUltimo(hoje); if (dia === ultimo) setDia(hoje) } // virou o dia com o app aberto
  const ctx = useMemo(() => ({ dia, hoje, mudar: setDia }), [dia, hoje])
  const { pathname } = useLocation(), noTreino = pathname === '/academia' || pathname === '/casa', [vinhaDoTreino, setVinha] = useState(noTreino)
  // abrir um treino muda o dia escolhido; ao sair, volta para hoje, senão a comida iria para o dia do treino
  if (vinhaDoTreino !== noTreino) { setVinha(noTreino); if (!noTreino) setDia(hoje) }
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  if (!acesso.data) return (
    <div className="grid min-h-dvh place-items-center p-6 text-center"><div><Logo className="mx-auto size-16" />
      {acesso.error && <><p className="mt-5 font-semibold">O TrackHealth não respondeu.</p><p className="mt-1 text-suave">Confira a internet e se o servidor está ligado.</p><button className="mt-4 rounded-full bg-lilas px-6 py-3 font-semibold text-white" onClick={() => acesso.refetch()}>Tentar de novo</button></>}
    </div></div>
  )
  if (!acesso.data.logado) return <><Entrar novo={!acesso.data.configurado} entrou={() => { cliente.setQueryData(['acesso'], { configurado: true, logado: true }); guarda.por('th.logado', '1') }} /><Avisos /></>
  return (
    <DiaCtx value={ctx}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-3 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Ir para o conteúdo</a>
      <div className="lg:grid lg:grid-cols-[15rem_1fr]">
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-linha bg-white p-5 lg:flex">
          <div className="mb-8 flex items-center gap-3 px-1"><Logo /><span className="text-xl font-extrabold tracking-tight">TrackHealth</span></div>
          <nav aria-label="Principal" className="grid gap-1.5">
            {MENU.map(({ para, nome, Ic }) => <NavLink key={para} to={para} className={({ isActive }) => `flex h-12 items-center gap-3 rounded-2xl px-4 font-semibold transition-colors ${isActive ? 'bg-lilas text-white' : 'text-suave hover:bg-lilas-fundo hover:text-lilas-escuro'}`}><Ic size={20} />{nome}</NavLink>)}
          </nav>
          <div className="mt-auto"><Sincronia /></div>
        </aside>
        <main id="conteudo" className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-36 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
          <div className="lg:hidden"><Sincronia /></div>
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/academia" element={<Treino key="a" local="academia" />} />
            <Route path="/casa" element={<Treino key="c" local="casa" />} />
            <Route path="/cardio" element={<Cardio />} />
            <Route path="/nutricao" element={<Nutricao />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <BarraInferior />
      <Avisos />
    </DiaCtx>
  )
}

function Sincronia() {
  const { pendentes, semRede } = useSincronia()
  if (!pendentes && !semRede) return null
  return <p role="status" className={`mb-3 flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium ${semRede ? 'bg-alerta-fundo text-alerta' : 'bg-lilas-fundo text-lilas-escuro'}`}>
    {semRede ? <CloudOff size={16} className="shrink-0" /> : <RefreshCw size={16} className="shrink-0 animate-spin" />}
    {semRede ? (pendentes ? `Sem conexão. ${pendentes} ${pendentes === 1 ? 'registro guardado' : 'registros guardados'} no aparelho.` : 'Sem conexão') : 'Salvando'}
  </p>
}

function BarraInferior() {
  const [aberto, setAberto] = useState(false), { pathname } = useLocation()
  const item = (para: string, nome: string, Ic: typeof House, ativo: boolean) => (
    <NavLink to={para} className={`flex flex-col items-center gap-1 pt-2.5 text-xs font-semibold ${ativo ? 'text-lilas-escuro' : 'text-suave'}`}><Ic size={22} strokeWidth={ativo ? 2.5 : 2} />{nome}</NavLink>
  )
  return (
    <>
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-linha bg-white pb-[max(0.6rem,env(safe-area-inset-bottom))] lg:hidden">
        {item('/', 'Início', LayoutDashboard, pathname === '/')}
        {item('/academia', 'Treino', Dumbbell, ['/academia', '/casa'].includes(pathname))}
        <button type="button" aria-label="Registrar" onClick={() => setAberto(true)} className="mx-auto -mt-5 grid size-15 place-items-center rounded-full bg-lilas text-white shadow-lg shadow-lilas/35 ring-6 ring-fundo active:bg-lilas-escuro"><Plus size={28} /></button>
        {item('/cardio', 'Cardio', Bike, pathname === '/cardio')}
        {item('/nutricao', 'Nutrição', Utensils, pathname === '/nutricao')}
      </nav>
      {aberto && <Registrar fechar={() => setAberto(false)} />}
    </>
  )
}
function Registrar({ fechar }: { fechar: () => void }) {
  const ir = useNavigate(), hoje = useHoje(), r = useResumo(inicioSemana(hoje), hoje), ml = r.data?.dias.find(d => d.data === hoje)?.aguaMl
  const linhas = [
    { Ic: Droplets, nome: 'Beber 500 ml de água', apoio: ml === undefined ? 'Abra o Início com internet uma vez para usar aqui' : `Hoje: ${litros(ml)}`, inativo: ml === undefined || ml >= 6000, f: () => { salvarAgua(hoje, ml! + 500); avisar(`Água: ${litros(ml! + 500)} hoje`) } },
    { Ic: Utensils, nome: 'Registrar refeição', apoio: 'Buscar alimento ou usar o plano', f: () => ir('/nutricao') },
    { Ic: Dumbbell, nome: 'Treinar na academia', apoio: 'Treinos A, B, C e D', f: () => ir('/academia') },
    { Ic: House, nome: 'Treinar em casa', apoio: 'Mochila, garrafas e cadeira', f: () => ir('/casa') },
    { Ic: Bike, nome: 'Registrar cardio', apoio: 'Atividade, tempo e intensidade', f: () => ir('/cardio') },
  ]
  return <Folha titulo="O que você quer registrar?" fechar={fechar}><div className="grid gap-2">
    {linhas.map(({ Ic, nome, apoio, f, inativo }) => <button key={nome} type="button" disabled={inativo} onClick={() => { f(); fechar() }} className="flex items-center gap-4 rounded-2xl bg-white p-3 text-left disabled:opacity-50"><span className="grid size-11 place-items-center rounded-full bg-lilas-fundo text-lilas-escuro"><Ic size={20} /></span><span><span className="block font-semibold">{nome}</span><span className="text-sm text-suave">{apoio}</span></span></button>)}
  </div></Folha>
}
