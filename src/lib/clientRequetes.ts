import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { journaliserErreur } from '@/lib/journal'

// Client de requêtes commun au site public (App.tsx) et à la console
// d'administration (src/admin/AppAdmin.tsx). Les erreurs de lecture et
// d'écriture inattendues vont au journal (Sprint 6).
export function creerClientRequetes() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: (e) => journaliserErreur(e, 'lecture') }),
    mutationCache: new MutationCache({ onError: (e) => journaliserErreur(e, 'action') }),
    defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
  })
}
