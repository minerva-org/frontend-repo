/**
 * Registra en el servidor, al momento, que el alumno salió de la pantalla del
 * quiz. Usa fetch con keepalive (no axios) para que el aviso se envíe aunque
 * el alumno esté cerrando o recargando la pestaña.
 */
export function registrarCambioPantalla(
  quizId: string,
  intentoId: string,
  preguntaId: string,
): void {
  const token = sessionStorage.getItem('token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  void fetch(
    `/api/quizzes/${encodeURIComponent(quizId)}/intentos/${encodeURIComponent(intentoId)}/cambios-pantalla`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ preguntaId }),
      keepalive: true,
    },
  ).catch(() => {
    // Sin red no hay nada que hacer; no debe interrumpir el quiz.
  });
}
