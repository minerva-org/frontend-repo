import type { QuizGenerationResumen, QuizGenerationTaskStatus } from '../types/QuizTypes';

/**
 * Mensaje de advertencia para el toast cuando el quiz no salió exactamente
 * como se pidió (contenido insuficiente, tope de 30 preguntas, etc.).
 * Devuelve null si no hay nada que avisar.
 */
export function mensajeAdvertenciaQuiz(
  resumen: QuizGenerationResumen | null | undefined,
): string | null {
  const advertencias = (resumen?.advertencias ?? [])
    .map((advertencia) => advertencia.trim())
    .filter(Boolean);
  if (!resumen || advertencias.length === 0) return null;
  const solicitadas = resumen.limiteAplicado
    ? Math.min(resumen.solicitadas, 30)
    : resumen.solicitadas;
  const encabezado = resumen.generadas < solicitadas
    ? `Se generaron ${resumen.generadas} de ${resumen.solicitadas} preguntas solicitadas.`
    : `Se generaron ${resumen.generadas} preguntas.`;
  return [encabezado, ...advertencias].join(' ');
}

/**
 * La tarea terminó porque el filtro de alcance rechazó el prompt: el mensaje
 * explica lo que puede hacer el agente y se muestra como orientación, no como error.
 */
export function esPromptFueraDeAlcance(
  status: Pick<QuizGenerationTaskStatus, 'estado' | 'error' | 'avance'> | null | undefined,
): status is Pick<QuizGenerationTaskStatus, 'estado' | 'avance'> & { error: string } {
  return status?.estado === 'ERROR'
    && status.avance?.etapa === 'FUERA_DE_ALCANCE'
    && Boolean(status.error?.trim());
}
