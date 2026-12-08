import type {
  MetricsAssistantEnfoque,
  MetricsAssistantScope,
} from '../services/metricsAssistantService';

/** Preguntas sugeridas para interpretar los datos de la pantalla. */
const SUGERENCIAS_ANALISIS: Record<MetricsAssistantScope, string[]> = {
  QUIZ: [
    'Resume los principales hallazgos de este quiz.',
    '¿Qué preguntas muestran mayor dificultad o pérdida de foco?',
    'Propón ajustes didácticos para reforzar los conceptos con menor acierto.',
  ],
  GRUPO: [
    'Interpreta el desempeño actual del grupo.',
    '¿Qué patrones aparecen entre aciertos, aprobación y foco?',
    'Diseña una planeación de reforzamiento basada en estas métricas.',
  ],
  DOCENTE: [
    'Resume el desempeño de mis grupos.',
    '¿Qué grupo necesita una intervención didáctica prioritaria?',
    'Diseña una planeación de reforzamiento para los próximos temas.',
  ],
  PLANTEL: [
    'Resume los indicadores más relevantes de este plantel.',
    '¿Qué riesgos o prioridades sugieren los datos disponibles?',
    'Propón tres acciones académicas con base en estas métricas.',
  ],
  INSTITUCION: [
    'Resume los hallazgos institucionales y sus prioridades.',
    '¿Qué planteles, materias o grupos requieren atención?',
    'Propón un plan de mejora pedagógica con base en los datos.',
  ],
};

/** Preguntas sugeridas para decidir qué hacer en clase. */
const SUGERENCIAS_PLANEACION: Record<MetricsAssistantScope, string[]> = {
  QUIZ: [
    '¿Qué debo reforzar en la próxima clase a partir de este quiz?',
    'Propón una actividad breve para los conceptos con menor acierto.',
    '¿Cómo puedo verificar que el grupo ya domina estos temas?',
  ],
  GRUPO: [
    '¿Qué debería reforzar con este grupo la próxima semana?',
    'Propón una actividad de 20 minutos para el tema con más errores.',
    'Arma una secuencia de reforzamiento para los alumnos que van atrasados.',
  ],
  DOCENTE: [
    '¿Con qué grupo conviene empezar una intervención y qué haría?',
    'Propón estrategias para los temas que fallan en varios de mis grupos.',
    'Arma un plan de reforzamiento para las próximas dos semanas.',
  ],
  PLANTEL: [
    '¿Qué acciones académicas priorizarías este periodo?',
    'Propón un acompañamiento para los grupos con menor aprobación.',
    '¿Cómo daríamos seguimiento a esas acciones?',
  ],
  INSTITUCION: [
    '¿Qué líneas de mejora pedagógica priorizarías?',
    'Propón un programa de acompañamiento para los planteles con más riesgo.',
    '¿Qué indicadores usarías para dar seguimiento al plan?',
  ],
};

export function sugerenciasMinerva(
  scope: MetricsAssistantScope,
  enfoque: MetricsAssistantEnfoque = 'ANALISIS',
): string[] {
  return enfoque === 'PLANEACION'
    ? SUGERENCIAS_PLANEACION[scope]
    : SUGERENCIAS_ANALISIS[scope];
}

/** Textos del panel según el enfoque de la pantalla. */
export function textosMinerva(enfoque: MetricsAssistantEnfoque = 'ANALISIS') {
  return enfoque === 'PLANEACION'
    ? {
      subtitulo: 'Planeación didáctica',
      pregunta: '¿Qué quieres planear?',
    }
    : {
      subtitulo: 'Consulta estadística y didáctica',
      pregunta: '¿Qué deseas analizar?',
    };
}
