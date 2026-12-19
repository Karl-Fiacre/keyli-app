import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { useSession } from '@/partage/hooks/useSession'
import type { NiveauConsole } from '@/partage/lib/accesConsole'
import type { Database } from '@/integrations/supabase/types'

type Enums = Database['public']['Enums']
export type StatutDocument = Enums['document_status_keyli']
export type StatutSignalement = Enums['report_status_keyli']

// Niveau d'accès du compte connecté (null : aucun accès). Confort
// d'interface uniquement : chaque lecture et action est contrôlée en base.
export function useAccesConsole() {
  const { session } = useSession()
  const userId = session?.user.id
  return useQuery({
    queryKey: ['acces-console', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mon_acces_console_keyli').maybeSingle()
      if (error) throw error
      return data as { niveau: NiveauConsole; villes: string[] } | null
    },
  })
}

// Indicateurs de base (une ligne), pour les admins
export function useIndicateurs(actif = true) {
  return useQuery({
    queryKey: ['admin', 'indicateurs'],
    enabled: actif,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_indicateurs_keyli').single()
      if (error) throw error
      return data
    },
  })
}

// Activité quotidienne des 30 derniers jours (mini-graphiques)
export function useActiviteQuotidienne() {
  return useQuery({
    queryKey: ['admin', 'activite'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_activite_quotidienne_keyli', { p_jours: 30 })
      if (error) throw error
      return data
    },
  })
}

// File de vérification par statut (en attente : les plus anciens d'abord)
export function useFileVerification(statut: StatutDocument) {
  return useQuery({
    queryKey: ['admin', 'verification', statut],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_file_verification_keyli', { p_statut: statut })
      if (error) throw error
      return data
    },
  })
}

// Lien temporaire (5 min) vers un fichier du bucket privé — lecture admin
// autorisée par la policy du bucket. L'ouverture du lien revient à chaque
// application (web : src/lib/documents.ts).
export async function lienDocumentTemporaire(chemin: string): Promise<string> {
  const { data, error } = await supabase.storage.from('documents_keyli').createSignedUrl(chemin, 300)
  if (error || !data) throw error ?? new Error('Document introuvable')
  return data.signedUrl
}

function useInvaliderAdmin() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: ['admin'] })
}

// Approuver / rejeter (motif obligatoire au rejet) — fonction auditée
export function useReviserDocument() {
  const invalider = useInvaliderAdmin()
  return useMutation({
    mutationFn: async ({ id, decision, notes }: { id: string; decision: 'approved' | 'rejected'; notes?: string }) => {
      const { error } = await supabase.rpc('admin_reviser_document_keyli', {
        p_document: id,
        p_decision: decision,
        p_notes: notes?.trim() || undefined,
      })
      if (error) throw error
    },
    onSuccess: invalider,
  })
}

// File de modération par statut
export function useFileSignalements(statut: StatutSignalement) {
  return useQuery({
    queryKey: ['admin', 'signalements', statut],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_file_signalements_keyli', { p_statut: statut })
      if (error) throw error
      return data
    },
  })
}

// Actions de modération, toutes auditées en base
export function useModeration() {
  const invalider = useInvaliderAdmin()
  const traiter = useMutation({
    mutationFn: async ({ id, statut, note }: { id: string; statut: 'reviewed' | 'resolved'; note?: string }) => {
      const { error } = await supabase.rpc('admin_traiter_signalement_keyli', {
        p_report: id,
        p_statut: statut,
        p_note: note?.trim() || undefined,
      })
      if (error) throw error
    },
    onSuccess: invalider,
  })
  const retirerVerificationBien = useMutation({
    mutationFn: async ({ propertyId, motif }: { propertyId: string; motif: string }) => {
      const { error } = await supabase.rpc('admin_retirer_verification_bien_keyli', {
        p_property: propertyId,
        p_motif: motif,
      })
      if (error) throw error
    },
    onSuccess: invalider,
  })
  const suspendre = useMutation({
    mutationFn: async ({ userId, motif }: { userId: string; motif: string }) => {
      const { error } = await supabase.rpc('admin_suspendre_compte_keyli', { p_user: userId, p_motif: motif })
      if (error) throw error
    },
    onSuccess: invalider,
  })
  return { traiter, retirerVerificationBien, suspendre }
}

// Journal des erreurs (Sprint 6) : erreurs regroupées, les plus fréquentes d'abord
export function useErreursRecentes(jours: number) {
  return useQuery({
    queryKey: ['admin', 'erreurs', jours],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('erreurs_recentes_keyli', { p_jours: jours })
      if (error) throw error
      return data
    },
  })
}
