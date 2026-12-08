// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import TaskGeneratingOverlay from './TaskGeneratingOverlay';

describe('TaskGeneratingOverlay', () => {
  afterEach(cleanup);

  it('muestra etapa y barra de avance', () => {
    render(
      <TaskGeneratingOverlay
        visible
        title="Generando preguntas del quiz"
        subtitle="Pregunta 7/20 · Unidad 2 › Pilas › Push"
        avance={{ etapa: 'GENERANDO', actual: 7, total: 20, advertencias: [] }}
      />,
    );
    expect(screen.getByTestId('task-etapa').textContent).toContain('Generando preguntas');
    expect(screen.getByTestId('task-etapa').textContent).toContain('Paso 3/5');
    const barra = screen.getByRole('progressbar', { name: 'Avance de la tarea' });
    expect(barra.getAttribute('aria-valuenow')).toBe('7');
    expect(screen.getByText('7 / 20')).toBeTruthy();
  });

  it('sin avance no muestra barra', () => {
    render(<TaskGeneratingOverlay visible title="Generando" />);
    expect(screen.queryByRole('progressbar', { name: 'Avance de la tarea' })).toBeNull();
  });
});
