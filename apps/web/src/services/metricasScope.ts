import type { MetricsAssistantScope } from './metricsAssistantService';

export const TITULO_METRICAS_PLANTEL = 'Métricas del plantel';
export const TITULO_METRICAS_INSTITUCION = 'Métricas de la institución';
export const TITULO_METRICAS_DOCENTE = 'Métricas de mis grupos'

export interface ScopeMetricas {
  titulo: string;
  asistente?: Extract<MetricsAssistantScope, 'PLANTEL' | 'INSTITUCION'>;
}

/** Alcance de las métricas que ve cada rol en la pantalla de métricas. */
export function scopeMetricas(role: string | null | undefined): ScopeMetricas {
  switch (role) {
    case 'directorGeneral':
    case 'dev':
      return { titulo: TITULO_METRICAS_INSTITUCION, asistente: 'INSTITUCION' };
    case 'directorPlantel':
    case 'coordinador':
      return { titulo: TITULO_METRICAS_PLANTEL, asistente: 'PLANTEL' };
    case 'docente':
      return {titulo: TITULO_METRICAS_DOCENTE}
    default:
      return { titulo: TITULO_METRICAS_PLANTEL };
  }
}
