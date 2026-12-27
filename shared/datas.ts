/** Datas do app são sempre o dia local da pessoa, em 'AAAA-MM-DD'. A conta é feita em UTC para fugir de horário de verão. */
const D = 86_400_000
const ms = (d: string) => Date.parse(d + 'T00:00:00Z')
export const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
export const somar = (d: string, n: number) => iso(ms(d) + n * D)
export const diferenca = (a: string, b: string) => Math.round((ms(a) - ms(b)) / D)
/** 0 = segunda … 6 = domingo */
export const diaSemana = (d: string) => (new Date(ms(d)).getUTCDay() + 6) % 7
export const inicioSemana = (d: string) => somar(d, -diaSemana(d))
export const semanaDe = (d: string) => Array.from({ length: 7 }, (_, i) => somar(inicioSemana(d), i))
export const hojeLocal = (n = new Date()) =>
  `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
export const valida = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && iso(ms(d)) === d
export const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']
export const DIAS3 = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const curta = (d: string) => `${Number(d.slice(8))} ${MESES[Number(d.slice(5, 7)) - 1]}`
