/** Verdadeiro na versão que roda dentro de uma página do Claude. */
export const NO_CLAUDE = import.meta.env?.MODE === 'claude'
/** localStorage que não derruba o app quando o navegador bloqueia. */
export const guarda = {
  ler(k: string) { try { return localStorage.getItem(k) } catch { return null } },
  por(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* sem armazenamento: segue em memória */ } },
  tirar(k: string) { try { localStorage.removeItem(k) } catch { /* idem */ } },
}
