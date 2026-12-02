import { describe, expect, it, vi } from 'vitest';
import { TaskLifecycle } from './TaskLifecycle';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function lifecycleWith(cancelTask = vi.fn(async (_taskId: string) => {})) {
  return { cancelTask, lifecycle: new TaskLifecycle({ current: cancelTask }) };
}

describe('TaskLifecycle', () => {
  it('cancela la tarea en curso', async () => {
    const { cancelTask, lifecycle } = lifecycleWith();
    lifecycle.begin();
    lifecycle.start('t-1');

    lifecycle.cancel();
    await flush();

    expect(cancelTask).toHaveBeenCalledWith('t-1');
  });

  it('cancela la tarea que llega después de pulsar Cancelar', async () => {
    const { cancelTask, lifecycle } = lifecycleWith();
    lifecycle.begin();

    lifecycle.cancel();
    const started = lifecycle.start('t-tardia');
    await flush();

    expect(started).toBe(false);
    expect(cancelTask).toHaveBeenCalledWith('t-tardia');
  });

  it('no propaga el fallo de la petición de cancelar', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { lifecycle } = lifecycleWith(
      vi.fn(async () => { throw new Error('backend caído'); }),
    );
    lifecycle.begin();
    lifecycle.start('t-1');

    expect(() => lifecycle.cancel()).not.toThrow();
    await flush();

    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('al desmontar cancela solo lo que sigue en curso', async () => {
    const running = lifecycleWith();
    running.lifecycle.begin();
    running.lifecycle.start('t-activa');
    running.lifecycle.dispose();

    const finished = lifecycleWith();
    finished.lifecycle.begin();
    finished.lifecycle.start('t-terminada');
    finished.lifecycle.finish();
    finished.lifecycle.dispose();
    await flush();

    expect(running.cancelTask).toHaveBeenCalledWith('t-activa');
    expect(finished.cancelTask).not.toHaveBeenCalled();
  });

  it('una nueva tarea no hereda la cancelación de la anterior', async () => {
    const { cancelTask, lifecycle } = lifecycleWith();
    lifecycle.begin();
    lifecycle.cancel();
    lifecycle.reset();

    lifecycle.begin();
    const started = lifecycle.start('t-nueva');
    await flush();

    expect(started).toBe(true);
    expect(cancelTask).not.toHaveBeenCalled();
  });
});
