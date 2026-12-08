import { apiClient } from './ApiClient';

export type MetricsAssistantScope =
  | 'QUIZ'
  | 'GRUPO'
  | 'DOCENTE'
  | 'PLANTEL'
  | 'INSTITUCION';

/**
 * Enfoque por defecto de la pantalla: ANALISIS interpreta los datos y
 * PLANEACION conduce a acciones didácticas. Si el mensaje pide el otro
 * enfoque, Minerva lo detecta y responde con ese.
 */
export type MetricsAssistantEnfoque = 'ANALISIS' | 'PLANEACION';

export interface MetricsAssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface MetricsAssistantResponse {
  answer: string;
  model: string;
}

export async function askMetricsAssistant(
  scope: MetricsAssistantScope,
  entityId: string | undefined,
  prompt: string,
  messages: MetricsAssistantMessage[],
  enfoque: MetricsAssistantEnfoque = 'ANALISIS',
): Promise<MetricsAssistantResponse> {
  const { data } = await apiClient.post<MetricsAssistantResponse>(
    '/api/metrics-assistant/chat',
    { scope, entityId, prompt, messages, enfoque },
    { timeout: 260_000 },
  );
  return data;
}
