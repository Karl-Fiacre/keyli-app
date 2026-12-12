// Connexion — même formulaire, même validation et même hook que le web
// (src/pages/Connexion.tsx) : seule l'interface est native.
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useConnexion } from '@/partage/hooks/useCompte'
import { lireIdentifiant } from '@/partage/lib/telephone'
import { schemaIdentification, type DonneesIdentification } from '@/partage/lib/validation'
import { messageErreur } from '@/partage/lib/erreurs'
import { Bouton, Champ, Ecran, Logo, Message, Texte, Titre } from '@mobile/composants/base'
import { BoutonsSociaux } from '@mobile/composants/BoutonsSociaux'
import type { ParamsCompte } from '@mobile/navigation/types'

export default function Connexion({ navigation }: NativeStackScreenProps<ParamsCompte, 'Connexion'>) {
  const connexion = useConnexion()
  const { control, handleSubmit, formState } = useForm<DonneesIdentification>({
    resolver: zodResolver(schemaIdentification),
    defaultValues: { identifiant: '', motDePasse: '' },
  })

  const envoyer = handleSubmit((d) => {
    const qui = lireIdentifiant(d.identifiant)
    if (qui) connexion.mutate({ ...qui, motDePasse: d.motDePasse })
  })

  return (
    <Ecran centre>
      <View style={{ alignItems: 'center' }}>
        <Logo />
      </View>
      <Titre>Connexion</Titre>
      <Texte attenue>Retrouvez vos annonces, messages et visites.</Texte>

      {connexion.isError ? <Message>{messageErreur(connexion.error)}</Message> : null}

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
            textContentType="username"
            erreur={formState.errors.identifiant?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="motDePasse"
        render={({ field }) => (
          <Champ
            libelle="Mot de passe"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={() => void envoyer()}
            erreur={formState.errors.motDePasse?.message}
          />
        )}
      />

      <Bouton libelle="Se connecter" onPress={envoyer} chargement={connexion.isPending} />
      <Bouton libelle="Mot de passe oublié ?" variante="lien" onPress={() => navigation.navigate('MotDePasseOublie')} />
      <BoutonsSociaux />
      <Bouton libelle="Créer un compte" variante="secondaire" onPress={() => navigation.navigate('Inscription')} />
    </Ecran>
  )
}
