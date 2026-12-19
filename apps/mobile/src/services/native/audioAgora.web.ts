// Aperçu navigateur : le moteur d'appel Agora est natif et empêcherait
// l'application de s'ouvrir. Les appels n'y sont simplement pas proposés.
import type { SessionAudio } from './audioAgora'

export type { SessionAudio } from './audioAgora'

export const appelsDisponibles = () => false

export const rejoindreAppel = async (): Promise<SessionAudio> => {
  throw new Error('Les appels fonctionnent dans l’application Keyli installée depuis la boutique.')
}
