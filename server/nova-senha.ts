import { cifrar } from './acesso.ts'
import { abrirBanco, gravarConfig } from './banco.ts'
const senha = process.argv[2]
if (!senha || senha.length < 6) { console.error('Uso: npm run nova-senha -- "sua nova senha" (mínimo de 6 caracteres)'); process.exit(1) }
const db = await abrirBanco()
await gravarConfig(db, 'senha', cifrar(senha))
await db.execute('DELETE FROM acessos')
console.log('Senha trocada. Entre de novo no app.')
