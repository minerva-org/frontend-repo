import type { QuizGenerationResumen } from '../types/QuizTypes';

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
