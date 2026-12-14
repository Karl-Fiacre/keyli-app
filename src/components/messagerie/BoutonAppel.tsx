import { Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppelsWeb } from '@/components/appels/contexteAppels'

// « Appeler » dans une conversation : appel audio par Keyli (Agora), sans
// révéler les numéros. La base refuse un appel hors conversation ou bloqué.
export function BoutonAppel({
  interlocuteur,
  propertyId,
  nom,
}: {
  interlocuteur: string
  propertyId: string | null
  nom: string
}) {
  const { appeler, lancement, occupe } = useAppelsWeb()
  return (
    <div className="flex shrink-0 flex-col items-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={occupe || lancement.enCours}
        onClick={() => appeler({ interlocuteur, propertyId, nom })}
        aria-label={`Appeler ${nom}`}
      >
        <Phone className="h-4 w-4" aria-hidden />
        {lancement.enCours ? 'Appel…' : 'Appeler'}
      </Button>
      {lancement.erreur && (
        <p role="alert" className="mt-1 max-w-[14rem] text-right text-xs text-destructive-texte">
          {lancement.erreur}
        </p>
      )}
    </div>
  )
}
