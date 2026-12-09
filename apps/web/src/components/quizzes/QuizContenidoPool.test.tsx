// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import QuizContenidoPool from './QuizContenidoPool';
import type { PoolUnidad } from '../../utils/quizCurriculo';

const unidades: PoolUnidad[] = [
  {
    id: 'U1',
    etiqueta: 'Unidad 1 · Estructuras',
    temas: [
      { id: 'T1', etiqueta: '1.1 Pilas', subtemas: [{ id: 'C1', nombre: 'Push' }, { id: 'C2', nombre: 'Pop' }] },
      { id: 'T2', etiqueta: '1.2 Colas', subtemas: [{ id: 'C3', nombre: 'Enqueue' }] },
    ],
  },
  { id: 'U2', etiqueta: 'Unidad 2 · Grafos', temas: [{ id: 'T3', etiqueta: '2.1 BFS', subtemas: [{ id: 'C4', nombre: 'Cola' }] }] },
];

function Pool() {
  const [ids, setIds] = useState<string[]>([]);
  return <QuizContenidoPool unidades={unidades} seleccionados={ids} onChange={setIds} />;
}

afterEach(cleanup);

describe('QuizContenidoPool', () => {
  it('navega unidad → tema → subtema y agrega el subtema a la frase del prompt', () => {
    render(<Pool />);
    // Empieza plegado: solo el desplegable con el total de subtemas con contenido.
    const desplegable = screen.getByRole('button', { name: /Subtemas con contenido/ });
    expect(desplegable.getAttribute('aria-expanded')).toBe('false');
    expect(desplegable.textContent).toContain('4');
    expect(screen.queryByRole('button', { name: /Unidad 1/ })).toBeNull();
    fireEvent.click(desplegable);
    expect(screen.queryByRole('button', { name: /Push/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Unidad 1 · Estructuras/ }));
    expect(screen.queryByRole('button', { name: /Unidad 2/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /1\.1 Pilas/ }));

    const push = screen.getByRole('button', { name: /Push/ });
    fireEvent.click(push);
    expect(push.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Incluye solo el subtema: Push.')).toBeTruthy();
    const elegidos = screen.getByRole('list', { name: 'Subtemas elegidos' });
    expect(within(elegidos).getByText('Push')).toBeTruthy();

    // La miga "Unidades" regresa al inicio y el conteo refleja lo elegido.
    fireEvent.click(screen.getByRole('button', { name: 'Unidades' }));
    expect(screen.getByRole('button', { name: /Unidad 1 · Estructuras/ }).textContent).toContain('1/3');
  });

  it('elige todos los del tema y se quitan desde los chips', () => {
    render(<Pool />);
    fireEvent.click(screen.getByRole('button', { name: /Subtemas con contenido/ }));
    fireEvent.click(screen.getByRole('button', { name: /Unidad 1/ }));
    fireEvent.click(screen.getByRole('button', { name: /1\.1 Pilas/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Elegir todos los del tema' }));
    expect(screen.getByText('Incluye solo estos subtemas: Push, Pop.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar Push' }));
    expect(screen.getByText('Incluye solo el subtema: Pop.')).toBeTruthy();
    // Al plegar, los elegidos siguen a la vista.
    fireEvent.click(screen.getByRole('button', { name: /Subtemas con contenido/ }));
    expect(screen.getByRole('list', { name: 'Subtemas elegidos' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar todos' }));
    expect(screen.queryByRole('list', { name: 'Subtemas elegidos' })).toBeNull();
  });
});
