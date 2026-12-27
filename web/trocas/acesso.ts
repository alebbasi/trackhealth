/** Aqui quem protege os dados é a conta do Claude: não há senha própria. */
export async function acesso(app: any) { app.get('/api/acesso', async () => ({ configurado: true, logado: true })) }
