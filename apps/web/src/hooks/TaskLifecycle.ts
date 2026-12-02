export type CancelTask = (taskId: string) => Promise<void>;

/**
 * Ciclo de vida de una tarea de IA asíncrona. Permite cancelarla en cualquier
 * momento, incluso mientras la petición que la crea sigue en vuelo.
 */
export class TaskLifecycle {
  private taskId: string | null = null;
  private creating = false;
  private cancelOnCreate = false;
  private finished = false;
  private readonly cancelTaskRef: { readonly current: CancelTask | undefined };

  /** Recibe una ref para usar siempre la función de cancelar más reciente. */
  constructor(cancelTaskRef: { readonly current: CancelTask | undefined }) {
    this.cancelTaskRef = cancelTaskRef;
  }

  /** Llamar antes de la petición que crea la tarea. */
  begin() {
    this.taskId = null;
    this.creating = true;
    this.cancelOnCreate = false;
    this.finished = false;
  }

  /** Devuelve false si se canceló mientras se creaba: la tarea ya se pidió cancelar. */
  start(taskId: string): boolean {
    this.creating = false;
    if (this.cancelOnCreate) {
      this.cancelOnCreate = false;
      this.sendCancel(taskId);
      return false;
    }
    this.taskId = taskId;
    this.finished = false;
    return true;
  }

  finish() {
    this.finished = true;
  }

  cancel() {
    const taskId = this.taskId;
    this.taskId = null;
    if (taskId) {
      this.sendCancel(taskId);
    } else if (this.creating) {
      this.cancelOnCreate = true;
    }
  }

  /** Al desmontar solo se cancela lo que sigue en curso. */
  dispose() {
    if (this.finished) {
      this.taskId = null;
      return;
    }
    this.cancel();
  }

  reset() {
    this.taskId = null;
    this.creating = false;
    this.cancelOnCreate = false;
    this.finished = false;
  }

  private sendCancel(taskId: string) {
    const cancelTask = this.cancelTaskRef.current;
    if (!cancelTask) return;
    // Cancelar nunca debe bloquear la interfaz: si falla, la tarea caduca sola.
    void Promise.resolve()
      .then(() => cancelTask(taskId))
      .catch((caught: unknown) => {
        console.warn('[tarea-ia] No se pudo cancelar la tarea', taskId, caught);
      });
  }
}
