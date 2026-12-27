import { criarApp } from './app.ts'
import { abrirBanco } from './banco.ts'
const porta = Number(process.env.PORT ?? 3333)
const app = await criarApp(await abrirBanco(), { log: true })
await app.listen({ port: porta, host: process.env.HOST ?? (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1') })
console.log(`TrackHealth no ar: http://localhost:${porta}`)
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { app.close().then(() => process.exit(0)) })
