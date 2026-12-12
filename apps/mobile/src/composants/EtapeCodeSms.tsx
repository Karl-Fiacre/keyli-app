// Dernière étape de l'inscription par numéro : code reçu par SMS. Même hook
// que le web ; le parcours de compte se referme seul à l'ouverture de session.
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useRenvoiCodeSms, useVerifierCodeSms } from '@/partage/hooks/useCompte'
import { messageErreur } from '@/partage/lib/erreurs'
import { afficherMobileCI } from '@/partage/lib/telephone'
import { schemaCodeSms, type DonneesCodeSms } from '@/partage/lib/validation'
import { Bouton, Champ, Ecran, Message, Texte, Titre } from '@mobile/composants/base'

const ATTENTE_S = 60 // Supabase : un SMS par minute au plus

export function EtapeCodeSms({
  telephone,
  motDePasse,
  onRetour,
}: {
  telephone: string
  motDePasse: string
  onRetour: () => void
}) {
  const verification = useVerifierCodeSms()
  const renvoi = useRenvoiCodeSms()
  const [attente, setAttente] = useState(ATTENTE_S)
  const { control, handleSubmit, formState } = useForm<DonneesCodeSms>({
    resolver: zodResolver(schemaCodeSms),
    defaultValues: { code: '' },
  })

  useEffect(() => {
    if (attente <= 0) return
    const t = setTimeout(() => setAttente((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [attente])

  return (
    <Ecran centre>
      <Titre>Vérifiez votre numéro</Titre>
      <Texte>
        Si le {afficherMobileCI(telephone)} n'a pas déjà un compte, un code à 6 chiffres vient d'y être envoyé par SMS.
      </Texte>
      {verification.isError ? <Message>{messageErreur(verification.error)}</Message> : null}
      {renvoi.isError ? <Message>{messageErreur(renvoi.error)}</Message> : null}
      {renvoi.isSuccess ? <Message type="succes">Un nouveau code vient d'être envoyé.</Message> : null}
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <Champ
            libelle="Code reçu par SMS"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            erreur={formState.errors.code?.message}
          />
        )}
      />
      <Bouton
        libelle="Valider mon numéro"
        onPress={handleSubmit((d) => verification.mutate({ telephone, code: d.code, motDePasse }))}
        chargement={verification.isPending}
      />
      {attente > 0 ? (
        <Texte attenue>Nouveau code possible dans {attente} s.</Texte>
      ) : (
        <Bouton
          libelle="Renvoyer le code"
          variante="secondaire"
          onPress={() => renvoi.mutate(telephone, { onSuccess: () => setAttente(ATTENTE_S) })}
          chargement={renvoi.isPending}
        />
      )}
      <Bouton libelle="Modifier mon numéro" variante="lien" onPress={onRetour} />
    </Ecran>
  )
}
