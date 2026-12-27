import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ClipboardCheck, Coffee, Cookie, CopyPlus, MoonStar, Pencil, Plus, Search, Store, Trash2, UtensilsCrossed, X, Apple } from 'lucide-react'
import { useDeferredValue, useEffect, useState } from 'react'
import { escalar, fmt, NOMES, somarMacros } from '@shared/calculos'
import { curta, somar } from '@shared/datas'
import { PLANO_ALIMENTAR, REFEICOES, TROCAS_PLANO } from '@shared/plano'
import type { Alimento, Consumo, Macros, Refeicao } from '@shared/tipos'
import { NO_CLAUDE } from '../dados/ambiente'
import { agir, cliente, ler } from '../dados/api'
import { adicionarConsumo, editarConsumo, removerConsumo, useConsumo, useDia, useRecentes, useResumo, type DadosConsumo } from '../dados/ganchos'
import { avisar } from '../ui/avisos'
import { Anel, Botao, Campo, Carregando, Cartao, FaixaDias, Folha, Icone, Medidor, NavegaSemana, Numero, Selecao } from '../ui/base'
import { ArteNutricao } from '../ui/ilustracoes'
import { Topo } from '../ui/topo'

const ICONES = { cafe: Coffee, almoco: UtensilsCrossed, lanche: Apple, jantar: MoonStar, extra: Cookie }
const COR = { p: 'var(--color-prot)', c: 'var(--color-carb)', g: 'var(--color-gord)', f: 'var(--color-fibra)' }
const linhaMacros = (m: Macros) => `P ${fmt(m.p)}  C ${fmt(m.c)}  G ${fmt(m.g)}`
const nomeRef = (r: Refeicao) => REFEICOES.find(x => x.id === r)!.nome

export default function Nutricao() {
  const { dia, hoje } = useDia(), q = useConsumo(dia), sem = useResumo(dia, hoje).data
  const [add, setAdd] = useState<Refeicao | null>(null), [ed, setEd] = useState<Consumo | null>(null)
  const topo = <Topo titulo="Nutrição" Arte={ArteNutricao} apoio="Busque, escolha a porção e pronto: calorias e macros entram na conta na hora." />
  if (!q.data) return <>{topo}<Carregando erro={q.error} tentar={() => q.refetch()} /></>
  const { itens, metas } = q.data, t = somarMacros(itens), resta = metas.kcal - t.kcal
  async function doPlano(r: Exclude<Refeicao, 'extra'>) {
    try { adicionarConsumo(dia, r, await Promise.all(PLANO_ALIMENTAR[r].map(async ([id, gramas, porcao]) => ({ alimento: await cliente.fetchQuery({ queryKey: ['alimento', id], staleTime: Infinity, queryFn: () => ler<Alimento>('/alimentos/' + id) }), gramas, porcao })))); avisar(`${nomeRef(r)} do plano registrado`) }
    catch (e) { avisar((e as Error).message, { erro: true }) }
  }
  async function deOntem(r: Refeicao) {
    try {
      const ontem = await cliente.fetchQuery({ queryKey: ['consumo', somar(dia, -1)], queryFn: () => ler<DadosConsumo>('/consumo?data=' + somar(dia, -1)) }), l = ontem.itens.filter(x => x.refeicao === r)
      if (!l.length) return avisar('Nada registrado nesta refeição no dia anterior.')
      adicionarConsumo(dia, r, await Promise.all(l.map(async x => ({ alimento: await ler<Alimento>('/alimentos/' + x.alimentoId), gramas: x.gramas, porcao: x.porcao }))))
      avisar(`${nomeRef(r)} copiado do dia anterior`)
    } catch (e) { avisar((e as Error).message, { erro: true }) }
  }
  return (
    <>
      {topo}
      <NavegaSemana />
      <div className="mt-2 mb-5"><FaixaDias marca={d => { const k = d === dia ? t.kcal : sem?.dias.find(x => x.data === d)?.kcal; return k ? fmt(k) : '' }} /></div>
      <div className="grid gap-5 lg:grid-cols-[1fr_21rem] lg:items-start">
        <div className="lg:sticky lg:top-6 lg:order-2">
          <Cartao titulo={dia === hoje ? 'Hoje' : curta(dia)}>
            <div className="grid items-center justify-items-center gap-4 min-[380px]:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-1">
              <Anel pct={t.kcal / metas.kcal * 100} tamanho={136} cor={t.kcal > metas.kcal * 1.05 ? 'var(--color-alerta-barra)' : 'var(--color-lilas)'} rotulo={`${fmt(t.kcal)} de ${fmt(metas.kcal)} calorias`}><span className="block text-3xl leading-none font-extrabold">{fmt(t.kcal)}</span><span className="text-xs text-suave">de {fmt(metas.kcal)} kcal</span><span className={`mt-1 block text-xs font-bold ${resta < -metas.kcal * 0.05 ? 'text-alerta' : 'text-lilas-escuro'}`}>{resta >= 0 ? `Restam ${fmt(resta)}` : `${fmt(-resta)} acima`}</span></Anel>
              <div className="grid w-full min-w-0 gap-3">{(['p', 'c', 'g', 'f'] as const).map(k => <div key={k}><div className="mb-1.5 flex justify-between gap-1 text-sm"><span>{k === 'c' ? 'Carbo' : NOMES[k]}</span><span className="shrink-0"><b>{fmt(t[k])}</b>/{fmt(metas[k])} g</span></div><Medidor valor={t[k]} meta={metas[k]} cor={COR[k]} altura={6} limite={k === 'f' ? 99 : k === 'p' ? 1.15 : 1.05} rotulo={`${NOMES[k]}: ${fmt(t[k])} de ${fmt(metas[k])} g`} /></div>)}</div>
            </div>
          </Cartao>
          <details className="cartao mt-4 hidden lg:block"><summary className="cursor-pointer font-bold">Trocas do seu plano</summary><ul className="mt-3 grid gap-3 text-sm">{TROCAS_PLANO.map(x => <li key={x.de}><b>{x.de}</b><br /><span className="text-suave">{x.para}</span></li>)}</ul></details>
        </div>
        <div className="grid min-w-0 gap-4">
          {REFEICOES.map(r => {
            const l = itens.filter(x => x.refeicao === r.id), s = somarMacros(l), Ic = ICONES[r.id]
            return (
              <section key={r.id} className="cartao min-w-0">
                <header className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-lilas-fundo text-lilas-escuro"><Ic size={21} /></span>
                  <div className="min-w-0 flex-1"><h2 className="font-bold">{r.nome}</h2><p className="text-sm text-suave">{l.length ? <>{fmt(s.kcal)} kcal{r.kcal > 0 && ` de ${r.kcal}`}<span className="ml-2 hidden whitespace-pre sm:inline">{linhaMacros(s)}</span></> : r.kcal ? `Plano: ${r.kcal} kcal` : 'Beliscos, bebidas e extras'}</p></div>
                  <Botao pequeno tom={l.length ? 'claro' : 'cheio'} onClick={() => setAdd(r.id)}><Plus size={17} />Adicionar</Botao></header>
                {l.length > 0 && <ul className="mt-3 divide-y divide-linha border-t border-linha">{l.map(x => (
                  <li key={x.id} className="flex items-center gap-1 py-1"><button type="button" onClick={() => setEd(x)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-2 text-left hover:bg-fundo"><span className="min-w-0 flex-1"><span className="block leading-snug font-medium">{x.nome}</span><span className="text-sm whitespace-pre-wrap text-suave">{x.porcao ? `${x.porcao}, ` : ''}{fmt(x.gramas, x.gramas % 1 ? 1 : 0)} g   {linhaMacros(x)}</span></span><b className="shrink-0 text-sm">{fmt(x.kcal)} kcal</b></button>
                    <Icone rotulo={`Remover ${x.nome}`} onClick={() => { removerConsumo(x); avisar(`${x.nome} removido`, { acao: { nome: 'Desfazer', fazer: async () => { try { adicionarConsumo(x.data, x.refeicao, [{ alimento: await ler<Alimento>('/alimentos/' + x.alimentoId), gramas: x.gramas, porcao: x.porcao }]) } catch (e) { avisar((e as Error).message, { erro: true }) } } } }) }}><Trash2 size={17} /></Icone></li>
                ))}</ul>}
                {!l.length && <div className="mt-3 flex flex-wrap gap-2">{r.id !== 'extra' && <Botao tom="linha" pequeno onClick={() => doPlano(r.id as 'cafe')}><ClipboardCheck size={16} />Refeição do plano</Botao>}<Botao tom="texto" pequeno onClick={() => deOntem(r.id)}><CopyPlus size={16} />Copiar do dia anterior</Botao></div>}
              </section>
            )
          })}
          <p className="px-1 text-xs text-suave">Fontes: TACO (UNICAMP), IBGE e Open Food Facts. Os valores são médias por 100 g.</p>
        </div>
      </div>
      {add && <BuscaAlimento refeicao={add} data={dia} total={t} metaKcal={metas.kcal} fechar={() => setAdd(null)} />}
      {ed && <Editar x={ed} fechar={() => setEd(null)} />}
    </>
  )
}

function BuscaAlimento({ refeicao, data, total, metaKcal, fechar }: { refeicao: Refeicao; data: string; total: Macros; metaKcal: number; fechar: () => void }) {
  const [texto, setTexto] = useState(''), adiado = useDeferredValue(texto.trim()), [termo, setTermo] = useState('')
  const [sel, setSel] = useState<{ a: Alimento; g?: number } | null>(null), [form, setForm] = useState<Partial<Alimento> | null>(null), [marcas, setMarcas] = useState(false)
  useEffect(() => { const t = setTimeout(() => { setTermo(adiado); setMarcas(false) }, 90); return () => clearTimeout(t) }, [adiado])
  const q = useQuery({ queryKey: ['busca', termo], enabled: termo.length > 0, queryFn: ({ signal }) => ler<{ itens: Alimento[] }>('/alimentos?q=' + encodeURIComponent(termo), signal), placeholderData: (v, a) => (a?.queryKey[0] === 'busca' ? v : undefined), staleTime: 300_000 })
  const m = useQuery({ queryKey: ['marcas', termo], enabled: marcas && termo.length > 1, retry: false, staleTime: 3_600_000, queryFn: ({ signal }) => ler<{ itens: Alimento[] }>('/alimentos/marcas?q=' + encodeURIComponent(termo), signal) })
  const rec = useRecentes(refeicao)
  const confirmar = async (a: Alimento, gramas: number, porcao: string) => {
    try {
      const real = a.fonte === 'Open Food Facts' ? await agir<Alimento>('POST', '/alimentos/importar', { id: a.id }) : a
      adicionarConsumo(data, refeicao, [{ alimento: real, gramas, porcao }]); avisar(`${real.nome}: ${fmt(escalar(real, gramas).kcal)} kcal`); setSel(null); setTexto('')
    } catch (e) { avisar((e as Error).message, { erro: true }) }
  }
  if (form) return <FormAlimento inicial={form} fechar={() => setForm(null)} salvo={a => { setForm(null); void cliente.invalidateQueries({ queryKey: ['busca'] }); setSel({ a }) }} />
  if (sel) return <Porcao a={sel.a} g={sel.g} voltar={() => setSel(null)} fechar={fechar} acao="Adicionar" confirmar={(g, p) => confirmar(sel.a, g, p)} editar={sel.a.fonte === 'Meu alimento' ? () => { setForm(sel.a); setSel(null) } : undefined} />
  const itens = q.data?.itens ?? [], linha = (a: Alimento, g?: number) => <LinhaAlimento key={a.id} a={a} g={g} abrir={() => setSel({ a, g })} rapido={() => { const p = a.porcoes[0]; void confirmar(a, g ?? p?.[1] ?? 100, g ? '' : p?.[0] ?? '') }} />
  return (
    <Folha larga titulo={nomeRef(refeicao)} fechar={fechar} rodape={<div className="flex items-center justify-between gap-3 text-sm"><span>Total do dia: <b>{fmt(total.kcal)}</b> de {fmt(metaKcal)} kcal</span><Botao pequeno tom="claro" onClick={fechar}>Concluir</Botao></div>}>
      <div className="sticky top-0 z-10 -mx-1 bg-fundo px-1 pb-3"><div className="relative"><Search size={20} className="absolute top-4 left-4 text-suave" /><input autoFocus type="search" enterKeyHint="search" aria-label="Buscar alimento" placeholder="Arroz, frango, código de barras" className="campo !h-13 !rounded-full pr-12 pl-12 [&::-webkit-search-cancel-button]:hidden" value={texto} onChange={e => setTexto(e.target.value)} />{texto && <Icone rotulo="Limpar busca" className="absolute top-1 right-1" onClick={() => setTexto('')}><X size={18} /></Icone>}</div></div>
      {!termo ? <><h3 className="mb-2 font-bold">{rec.data?.length ? 'Você costuma comer' : 'Comece digitando um alimento'}</h3>{!rec.data?.length ? <p className="text-suave">Os que você registrar aparecem aqui, prontos para repetir em um toque.</p> : <ul className="grid gap-2">{rec.data.map(x => linha(x.alimento, x.gramas))}</ul>}</> : <>
        {q.error && !q.data ? <p className="py-6 text-suave">{q.error.message}</p> : <ul className="grid gap-2">{itens.map(a => linha(a))}</ul>}
        {q.isSuccess && !itens.length && <p className="py-4 font-semibold">Nada encontrado para “{termo}”.</p>}
        {marcas && <div className="mt-6"><h3 className="mb-2 font-bold">Produtos de marca</h3>{m.isPending ? <p className="text-suave">Buscando no Open Food Facts…</p> : m.error ? <p className="text-suave">{m.error.message}</p> : m.data.itens.length ? <ul className="grid gap-2">{m.data.itens.map(a => linha(a))}</ul> : <p className="text-suave">Nenhum produto de marca com esse nome.</p>}</div>}
        {q.isSuccess && termo.length > 1 && <div className="mt-6 rounded-2xl bg-lilas-fundo p-4"><p className="mb-3 font-semibold">Não era isso?</p><div className="flex flex-wrap gap-2">{!marcas && !NO_CLAUDE && <Botao pequeno tom="branco" onClick={() => setMarcas(true)}><Store size={16} />Buscar produtos de marca</Botao>}<Botao pequeno tom="branco" onClick={() => setForm({ nome: /^\d+$/.test(termo) ? '' : texto.trim() })}><Pencil size={15} />Cadastrar alimento</Botao></div></div>}
      </>}
    </Folha>
  )
}
function LinhaAlimento({ a, g, abrir, rapido }: { a: Alimento; g?: number; abrir: () => void; rapido: () => void }) {
  const p = a.porcoes[0], gr = g ?? p?.[1] ?? 100, m = escalar(a, gr)
  return <li className="flex items-center gap-1 rounded-2xl bg-white pr-2 ring-1 ring-linha"><button type="button" onClick={abrir} className="min-w-0 flex-1 rounded-2xl p-3 text-left"><span className="block leading-snug font-semibold">{a.nome}{a.marca && <span className="font-normal text-suave"> {a.marca}</span>}</span><span className="mt-0.5 block text-sm whitespace-pre-wrap text-suave">{g ? `${fmt(g)} g` : p ? `${p[0]} (${fmt(p[1])} g)` : '100 g'}   {linhaMacros(m)}</span></button><b className="shrink-0 text-sm">{fmt(m.kcal)} kcal</b><Icone rotulo={`Adicionar ${a.nome}`} onClick={rapido} className="!text-lilas-escuro"><Plus size={22} /></Icone></li>
}

function Porcao({ a, g, voltar, fechar, confirmar, acao, editar, extra }: { a: Alimento; g?: number; voltar?: () => void; fechar: () => void; confirmar: (g: number, p: string) => void; acao: string; editar?: () => void; extra?: React.ReactNode }) {
  const opcoes: [string, number][] = [...a.porcoes, ['Gramas', 1]]
  const [op, setOp] = useState(g || !a.porcoes.length ? opcoes.length - 1 : 0), [qtd, setQtd] = useState(g ?? (a.porcoes.length ? 1 : 100))
  const gramas = Math.min(5000, Math.round(qtd * opcoes[op][1] * 10) / 10), m = escalar(a, gramas), emG = op === opcoes.length - 1
  const enviar = () => { if (gramas > 0) confirmar(gramas, emG ? '' : `${fmt(qtd, qtd % 1 ? 1 : 0)} × ${opcoes[op][0].toLowerCase()}`) }
  return (
    <Folha titulo="Quanto você comeu?" fechar={fechar} rodape={<div className="flex gap-2">{voltar && <Botao tom="linha" onClick={voltar}><ArrowLeft size={17} />Voltar</Botao>}<Botao className="flex-1" disabled={!(gramas > 0)} onClick={enviar}>{acao}, {fmt(m.kcal)} kcal</Botao></div>}>
      <p className="text-2xl leading-tight font-extrabold">{a.nome}</p><p className="mt-1 text-sm text-suave">{a.marca ? `${a.marca}. ` : ''}Fonte: {a.fonte}</p>
      {editar && <Botao tom="texto" pequeno className="-ml-3" onClick={editar}><Pencil size={15} />Editar alimento</Botao>}
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Medida">{opcoes.map(([n, x], i) => <button key={n + i} type="button" aria-pressed={i === op} onClick={() => { setQtd(i === opcoes.length - 1 ? gramas || 100 : 1); setOp(i) }} className={`min-h-10 rounded-full px-4 py-1.5 text-sm font-semibold ${i === op ? 'bg-lilas text-white' : 'bg-white ring-1 ring-linha'}`}>{n}{i < opcoes.length - 1 && <span className="font-normal"> {fmt(x, x % 1 ? 1 : 0)} g</span>}</button>)}</div>
      <div className="my-5 flex items-center justify-center gap-3"><Botao tom="claro" className="!w-14 !px-0" aria-label="Menos" onClick={() => setQtd(Math.max(emG ? 5 : 0.5, qtd - (emG ? 10 : 0.5)))}>−</Botao><div className="text-center"><Numero autoFocus aria-label="Quantidade" valor={qtd} max={emG ? 5000 : 50} casas={1} mudar={setQtd} onEnter={enviar} className="w-32 rounded-2xl bg-white py-2 text-center text-4xl font-extrabold ring-1 ring-[#cfc9de] focus:outline-none" /><p className="mt-1 text-sm text-suave">{emG ? 'gramas' : `= ${fmt(gramas, gramas % 1 ? 1 : 0)} g`}</p></div><Botao tom="claro" className="!w-14 !px-0" aria-label="Mais" onClick={() => setQtd(Math.min(emG ? 5000 : 50, qtd + (emG ? 10 : 0.5)))}>+</Botao></div>
      {extra}
      <dl className="grid grid-cols-5 gap-2 rounded-2xl bg-white p-4 text-center">{(['kcal', 'p', 'c', 'g', 'f'] as const).map(k => <div key={k} className="min-w-0"><dd className="text-lg font-extrabold">{fmt(m[k], k === 'kcal' ? 0 : 1)}</dd><dt className="text-[0.6875rem] leading-tight text-suave">{k === 'kcal' ? 'kcal' : { p: 'proteína', c: 'carbo', g: 'gordura', f: 'fibras' }[k]}</dt></div>)}</dl>
    </Folha>
  )
}
function Editar({ x, fechar }: { x: Consumo; fechar: () => void }) {
  const [r, setR] = useState(x.refeicao), q = useQuery({ queryKey: ['alimento', x.alimentoId], retry: false, staleTime: Infinity, queryFn: () => ler<Alimento>('/alimentos/' + x.alimentoId) })
  if (q.isPending) return null
  const k = 100 / x.gramas // usa os valores gravados no registro
  const a: Alimento = { id: x.alimentoId, nome: x.nome, fonte: q.data?.fonte ?? 'registro anterior', marca: q.data?.marca, categoria: '', porcoes: q.data?.porcoes ?? [], kcal: x.kcal * k, p: x.p * k, c: x.c * k, g: x.g * k, f: x.f * k }
  return <Porcao a={a} g={x.gramas} fechar={fechar} acao="Salvar" confirmar={(g, p) => { editarConsumo(x, g, p, r); fechar() }} extra={<Selecao rotulo="Refeição" className="mb-5" value={r} onChange={e => setR(e.target.value as Refeicao)}>{REFEICOES.map(y => <option key={y.id} value={y.id}>{y.nome}</option>)}</Selecao>} />
}

function FormAlimento({ inicial, fechar, salvo }: { inicial: Partial<Alimento>; fechar: () => void; salvo: (a: Alimento) => void }) {
  const [a, setA] = useState({ id: inicial.id, nome: inicial.nome ?? '', marca: inicial.marca ?? '' }), [erro, setErro] = useState('')
  const por0 = inicial.porcoes?.[0], [base, setBase] = useState(100), [m, setM] = useState<Macros>({ kcal: inicial.kcal ?? 0, p: inicial.p ?? 0, c: inicial.c ?? 0, g: inicial.g ?? 0, f: inicial.f ?? 0 })
  const [pn, setPn] = useState(por0?.[0] ?? ''), [pg, setPg] = useState(por0?.[1] ?? 0)
  const calc = m.p * 4 + m.c * 4 + m.g * 9, estranho = m.kcal > 0 && Math.abs(calc - m.kcal) > Math.max(25, m.kcal * 0.25)
  async function salvar() {
    try {
      const k = 100 / (base || 100), r = (v: number) => Math.round(v * k * 10) / 10
      salvo(await agir<Alimento>('POST', '/alimentos', { ...a, kcal: r(m.kcal), p: r(m.p), c: r(m.c), g: r(m.g), f: r(m.f), porcoes: pn.trim() && pg ? [[pn.trim(), pg]] : base !== 100 && base > 0 ? [['Porção', base]] : [] })); avisar('Alimento salvo na sua base')
    } catch (e) { setErro((e as Error).message) }
  }
  return (
    <Folha titulo={inicial.id ? 'Editar alimento' : 'Cadastrar alimento'} fechar={fechar} rodape={<div className="flex gap-2">{inicial.id ? <Botao tom="linha" onClick={async () => { try { await agir('DELETE', '/alimentos/' + inicial.id); avisar('Alimento excluído'); fechar() } catch (e) { setErro((e as Error).message) } }}><Trash2 size={16} />Excluir</Botao> : <Botao tom="linha" onClick={fechar}>Voltar</Botao>}<Botao className="flex-1" disabled={a.nome.trim().length < 2} onClick={salvar}>Salvar alimento</Botao></div>}>
      <div className="grid gap-4">
        <p className="text-sm text-suave">Copie os números do rótulo. O alimento fica salvo e aparece nas próximas buscas.</p>
        <Campo rotulo="Nome"><input className="campo" maxLength={120} value={a.nome} onChange={e => setA({ ...a, nome: e.target.value })} /></Campo>
        <Campo rotulo="Marca (opcional)"><input className="campo" maxLength={60} value={a.marca} onChange={e => setA({ ...a, marca: e.target.value })} /></Campo>
        <Campo rotulo="Os valores do rótulo são para quantos gramas?"><Numero className="campo" valor={base} max={1000} mudar={setBase} vazio="100" /></Campo>
        <div className="grid grid-cols-2 gap-3">{(['kcal', 'p', 'c', 'g', 'f'] as const).map(k => <Campo key={k} rotulo={k === 'kcal' ? 'Calorias (kcal)' : NOMES[k] + ' (g)'}><Numero className="campo" valor={m[k]} max={5000} mudar={v => setM({ ...m, [k]: v })} /></Campo>)}</div>
        {estranho && <p className="rounded-xl bg-alerta-fundo px-4 py-3 text-sm text-alerta">Pelos macros, seriam cerca de {fmt(calc)} kcal. Vale conferir o rótulo.</p>}
        <div className="grid grid-cols-2 gap-3"><Campo rotulo="Medida caseira (opcional)"><input className="campo" maxLength={40} placeholder="Fatia, unidade" value={pn} onChange={e => setPn(e.target.value)} /></Campo><Campo rotulo="Peso da medida (g)"><Numero className="campo" valor={pg} max={5000} mudar={setPg} /></Campo></div>
        {erro && <p role="alert" className="text-sm font-medium text-alerta">{erro}</p>}
      </div>
    </Folha>
  )
}
