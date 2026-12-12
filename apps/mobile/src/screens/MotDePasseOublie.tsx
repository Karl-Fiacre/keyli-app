// Mot de passe oublié — compte ouvert avec un email : lien qui s'ouvre sur le
// site ; compte ouvert avec un numéro : code par SMS, saisi ici avec le
// nouveau mot de passe (mêmes hooks que le web).
import { useState, type ComponentProps } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useDemandeCodeSms, useDemandeReinitialisation, useVerifierCodeSms } from '@/partage/hooks/useCompte'
import { afficherMobileCI, lireIdentifiant } from '@/partage/lib/telephone'
import {
  schemaIdentifiant,
  schemaReinitialisationSms,
  type DonneesIdentifiant,
  type DonneesReinitialisationSms,
} from '@/partage/lib/validation'
import { messageErreur } from '@/partage/lib/erreurs'
import { Bouton, Champ, Ecran, Message, Texte, Titre } from '@mobile/composants/base'

export default function MotDePasseOublie() {
  const demande = useDemandeReinitialisation()
  const demandeSms = useDemandeCodeSms()
  const [telephone, setTelephone] = useState<string | null>(null)
  const { control, handleSubmit, formState } = useForm<DonneesIdentifiant>({
    resolver: zodResolver(schemaIdentifiant),
    defaultValues: { identifiant: '' },
  })
  const envoyer = handleSubmit((d) => {
    const qui = lireIdentifiant(d.identifiant)
    if (!qui) return
    demande.reset()
    demandeSms.reset()
    if ('email' in qui) demande.mutate(qui.email)
    else demandeSms.mutate(qui.telephone, { onSuccess: () => setTelephone(qui.telephone) })
  })
  const erreur = demande.error ?? demandeSms.error

  if (telephone) return <NouveauMotDePasseSms telephone={telephone} />

  return (
    <Ecran centre>
      <Titre>Mot de passe oublié</Titre>
      {demande.isSuccess ? (
        <Message type="succes">
          Si un compte existe pour cette adresse, un lien de réinitialisation vient d'être envoyé. Ouvrez-le pour
          choisir un nouveau mot de passe.
        </Message>
      ) : (
        <>
          <Texte attenue>Recevez un lien par email, ou un code par SMS, pour choisir un nouveau mot de passe.</Texte>
          {erreur ? <Message>{messageErreur(erreur)}</Message> : null}
          <Controller
            control={control}
            name="identifiant"
            render={({ field }) => (
              <Champ
                libelle="Email ou numéro mobile"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                erreur={formState.errors.identifiant?.message}
              />
            )}
          />
          <Bouton libelle="Continuer" onPress={envoyer} chargement={demande.isPending || demandeSms.isPending} />
        </>
      )}
    </Ecran>
  )
}

// Code et nouveau mot de passe ensemble : l'écran se referme dès que le code
// ouvre la session (navigation/Racine.tsx), une étape séparée serait perdue.
function NouveauMotDePasseSms({ telephone }: { telephone: string }) {
  const verification = useVerifierCodeSms()
  const { control, handleSubmit, formState } = useForm<DonneesReinitialisationSms>({
    resolver: zodResolver(schemaReinitialisationSms),
    defaultValues: { code: '', motDePasse: '', confirmation: '' },
  })
  const champ = (
    nom: keyof DonneesReinitialisationSms,
    libelle: string,
    options: Partial<ComponentProps<typeof Champ>>,
  ) => (
    <Controller
      control={control}
      name={nom}
      render={({ field }) => (
        <Champ
          libelle={libelle}
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          erreur={formState.errors[nom]?.message}
          {...options}
        />
      )}
    />
  )

  return (
    <Ecran centre>
      <Titre>Nouveau mot de passe</Titre>
      <Texte>Si un compte existe avec le {afficherMobileCI(telephone)}, un code vient d'y être envoyé par SMS.</Texte>
      {verification.isError ? <Message>{messageErreur(verification.error)}</Message> : null}
      {champ('code', 'Code reçu par SMS', {
        keyboardType: 'number-pad',
        autoComplete: 'one-time-code',
        textContentType: 'oneTimeCode',
        maxLength: 6,
      })}
      {champ('motDePasse', 'Nouveau mot de passe (8 caractères minimum)', {
        secureTextEntry: true,
        autoComplete: 'new-password',
        textContentType: 'newPassword',
      })}
      {champ('confirmation', 'Confirmer le mot de passe', { secureTextEntry: true, textContentType: 'newPassword' })}
      <Bouton
        libelle="Changer mon mot de passe"
        onPress={handleSubmit((d) => verification.mutate({ telephone, code: d.code, motDePasse: d.motDePasse }))}
        chargement={verification.isPending}
      />
    </Ecran>
  )
}
