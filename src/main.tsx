import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { cliente } from './dados/api'
import './estilo.css'

// guarda no aparelho o que já foi visto, para abrir e registrar sem internet
const persister = createSyncStoragePersister({ storage: localStorage, key: 'th.cache', throttleTime: 600 })
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={cliente} persistOptions={{
      persister, maxAge: 7 * 86_400_000, buster: 'v2',
      dehydrateOptions: { shouldDehydrateQuery: q => q.state.status === 'success' && !['busca', 'marcas', 'acesso'].includes(q.queryKey[0] as string) },
    }}>
      <BrowserRouter><App /></BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
)
