import '../../styles/TaskGeneratingOverlay.css';
import type { AvanceTarea } from '../../types/QuizTypes';

interface TaskGeneratingOverlayProps {
  visible: boolean;
  title: string;
  subtitle?: string | null;
  onCancel?: () => void;
  /** Avance por etapas; con total muestra una barra actual/total. */
  avance?: AvanceTarea | null;
}

const ETAPAS: Record<string, string> = {
  INTERPRETANDO: 'Interpretando la solicitud',
  PLANIFICANDO: 'Planeando la cobertura',
  GENERANDO: 'Generando preguntas',
  VALIDANDO: 'Verificando el quiz',
  CORRIGIENDO: 'Corrigiendo preguntas',
};

const ORDEN_ETAPAS = Object.keys(ETAPAS);

/**
 * Overlay de bloqueo compartido para tareas de IA en curso
 * (generación de currículo, quizzes, etc.).
 */
export default function TaskGeneratingOverlay({
  visible,
  title,
  subtitle,
  onCancel,
  avance,
}: TaskGeneratingOverlayProps) {
  if (!visible) return null;
  const etapa = avance?.etapa ? ETAPAS[avance.etapa] ?? avance.etapa : null;
  const pasoEtapa = avance?.etapa ? ORDEN_ETAPAS.indexOf(avance.etapa) + 1 : 0;
  const total = avance?.total ?? 0;
  const actual = Math.min(avance?.actual ?? 0, total);
  const porcentaje = total > 0 ? Math.round((actual / total) * 100) : 0;
  return (
    <section className="task-generating" role="status" aria-live="polite">
      <article>
        <span className="spinner-border" role="status" />
        <strong>{title}</strong>
        {etapa && (
          <span className="badge text-bg-light" data-testid="task-etapa">
            {pasoEtapa > 0 ? `Paso ${pasoEtapa}/${ORDEN_ETAPAS.length} · ` : ''}
            {etapa}
          </span>
        )}
        {subtitle && <small>{subtitle}</small>}
        {total > 0 && (
          <div className="w-100" style={{ minWidth: 240 }}>
            <div
              className="progress"
              role="progressbar"
              aria-label="Avance de la tarea"
              aria-valuenow={actual}
              aria-valuemin={0}
              aria-valuemax={total}
              style={{ height: 8 }}
            >
              <div className="progress-bar" style={{ width: `${porcentaje}%` }} />
            </div>
            <small className="d-block text-center mt-1">
              {actual} / {total}
            </small>
          </div>
        )}
        {onCancel && (
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={onCancel}
          >
            <i className="bi bi-x-lg me-1" />
            Cancelar
          </button>
        )}
      </article>
    </section>
  );
}
