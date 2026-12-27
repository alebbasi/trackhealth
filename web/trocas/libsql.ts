import type { Database } from 'sql.js'

export type InValue = string | number | null
type Comando = string | { sql: string; args?: InValue[] }
/** A mesma interface do @libsql/client sobre um SQLite em memória. */
export function criarCliente(db: Database) {
  const executar = (c: Comando) => {
    const { sql, args = [] } = typeof c === 'string' ? { sql: c } : c, st = db.prepare(sql)
    try {
      st.bind(args)
      const rows: any[] = []
      while (st.step()) rows.push(st.get())
      return { columns: st.getColumnNames(), rows }
    } finally { st.free() }
  }
  return {
    execute: async (c: Comando) => executar(c),
    async batch(l: Comando[], _modo?: string) {
      db.run('BEGIN')
      try { const r = l.map(executar); db.run('COMMIT'); return r } catch (e) { db.run('ROLLBACK'); throw e }
    },
  }
}
export type Client = ReturnType<typeof criarCliente>
let atual: Client
export const usarCliente = (c: Client) => { atual = c }
export const createClient = (_o?: unknown) => atual
