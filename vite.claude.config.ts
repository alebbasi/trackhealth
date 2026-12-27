import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

/** Versão que roda inteira dentro de uma página do Claude: a API de server/ executa no navegador. */
const em = (p: string) => fileURLToPath(new URL(p, import.meta.url))
export default defineConfig({
  root: em('./web'), base: './', mode: 'claude', publicDir: false,
  plugins: [react(), tailwindcss()],
  define: { 'process.env': '{}' },
  resolve: { alias: [
    { find: '@shared', replacement: em('./shared') },
    { find: /^fastify$/, replacement: em('./web/trocas/fastify.ts') },
    { find: /^@fastify\/.*/, replacement: em('./web/trocas/vazio.ts') },
    { find: /^@libsql\/client$/, replacement: em('./web/trocas/libsql.ts') },
    { find: /^node:.*/, replacement: em('./web/trocas/node.ts') },
    { find: /^\.\/acesso\.ts$/, replacement: em('./web/trocas/acesso.ts') },
    { find: /^(fs|path|crypto)$/, replacement: em('./web/trocas/node.ts') },
  ] },
  build: { outDir: em('./dist-claude'), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
})
