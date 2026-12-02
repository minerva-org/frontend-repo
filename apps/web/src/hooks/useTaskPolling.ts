import { useEffect, useRef, useState } from 'react';
import { TaskLifecycle } from './TaskLifecycle';

export interface TaskPollingStatus {
  estado: string;
}

interface UseTaskPollingOptions<TStatus extends TaskPollingStatus> {
  enabled: boolean;
  fetchStatus: (taskId: string) => Promise<TStatus>;
  cancelStatus?: (taskId: string) => Promise<void>;
  intervalMs?: number;
  isTerminal?: (status: TStatus) => boolean;
}

export function useTaskPolling<TStatus extends TaskPollingStatus>({
  enabled,
  fetchStatus,
  cancelStatus,
  intervalMs = 1500,
  isTerminal = (status) =>
    status.estado === 'COMPLETADA' || status.estado === 'ERROR',
}: UseTaskPollingOptions<TStatus>) {
  const [taskId, setTaskId] = useState<string | null>(null);
  const [status, setStatus] = useState<TStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const fetchStatusRef = useRef(fetchStatus);
  const cancelStatusRef = useRef(cancelStatus);
  const isTerminalRef = useRef(isTerminal);

  fetchStatusRef.current = fetchStatus;
  cancelStatusRef.current = cancelStatus;
  isTerminalRef.current = isTerminal;

  const [lifecycle] = useState(() => new TaskLifecycle(cancelStatusRef));

  useEffect(() => () => lifecycle.dispose(), [lifecycle]);

  useEffect(() => {
    if (!enabled || !taskId) return;

    let cancelled = false;

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const poll = async () => {
      try {
        const next = await fetchStatusRef.current(taskId);
        if (cancelled) return;
        setStatus(next);
        setError(null);
        if (isTerminalRef.current(next)) {
          lifecycle.finish();
          clearTimer();
          return;
        }
      } catch (caught) {
        if (cancelled) return;
        setError(
          caught instanceof Error
            ? caught.message
            : 'No se pudo consultar la tarea.',
        );
        // No cancelamos la tarea por un fallo momentáneo de red o timeout.
        // Seguiremos consultando hasta COMPLETADA o ERROR.
        timerRef.current = window.setTimeout(poll, intervalMs);
        return;
      }
      timerRef.current = window.setTimeout(poll, intervalMs);
    };

    void poll();
    return () => {
      cancelled = true;
      clearTimer();
    };
  }, [enabled, intervalMs, lifecycle, taskId]);

  const clear = () => {
    setStatus(null);
    setError(null);
    setTaskId(null);
  };

  /** Llamar justo antes de crear la tarea, para poder cancelarla aunque aún no tenga id. */
  const begin = () => {
    lifecycle.begin();
    clear();
  };

  /** Devuelve false si el usuario canceló mientras se creaba la tarea. */
  const start = (id: string) => {
    if (!lifecycle.start(id)) return false;
    setStatus(null);
    setError(null);
    setTaskId(id);
    return true;
  };

  /** Deja de consultar de inmediato y pide cancelar la tarea en segundo plano. */
  const cancel = () => {
    lifecycle.cancel();
    clear();
  };

  const reset = () => {
    lifecycle.reset();
    clear();
  };

  return {
    taskId,
    status,
    error,
    begin,
    start,
    cancel,
    reset,
  };
}
