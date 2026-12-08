// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CurriculoCanvasEditor from './CurriculoCanvasEditor';
import { useCurriculoCanvasState } from './useCurriculoCanvasState';
import type { NodoCurricular } from '../../types/CurriculoCanvasTypes';

const nodo = (id: string, tipo: NodoCurricular['tipo'], hijos: NodoCurricular[] = []): NodoCurricular => ({
  id,
  tipo,
  nombre: `Nodo ${id}`,
  origen: 'materia',
  revisionEstado: 'original',
  contenido: [],
  hijos,
});

const arbol = nodo('m', 'materia', [nodo('u1', 'unidad')]);

function Editor() {
  const canvas = useCurriculoCanvasState(arbol);
  return (
    <CurriculoCanvasEditor
      canvas={canvas}
      title="Grupo"
      dirty={false}
      editable
      leftPanel={<aside>Panel de fuentes</aside>}
      renderDetail={({ selected }) => <aside>Detalle de {selected?.nombre ?? 'nada'}</aside>}
      estadoConcepto={() => 'sin_contenido'}
      toast={null}
      onToastChange={vi.fn()}
      onDirty={vi.fn()}
      onClose={vi.fn()}
      onSave={() => true}
      onDiscard={vi.fn()}
    />
  );
}

const cajon = (texto: string) => screen.getByText(texto, { exact: false }).closest('.curriculo-drawer');

beforeAll(() => {
  // jsdom no implementa la medición que usa el canvas al centrar nodos.
  Element.prototype.scrollTo ??= vi.fn();
});
afterEach(cleanup);

describe('CurriculoCanvasEditor: paneles en pantallas angostas', () => {
  it('los botones abren un cajón a la vez y lo cierran al repetir', () => {
    render(<Editor />);
    const fuentes = screen.getByRole('button', { name: 'Fuentes' });
    const estructura = screen.getByRole('button', { name: 'Estructura' });
    expect(cajon('Panel de fuentes')?.classList.contains('is-open')).toBe(false);

    fireEvent.click(fuentes);
    expect(cajon('Panel de fuentes')?.classList.contains('is-open')).toBe(true);
    expect(fuentes.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(estructura);
    expect(cajon('Panel de fuentes')?.classList.contains('is-open')).toBe(false);
    expect(cajon('Detalle de')?.classList.contains('is-open')).toBe(true);

    fireEvent.click(estructura);
    expect(cajon('Detalle de')?.classList.contains('is-open')).toBe(false);
  });

  it('al seleccionar un nodo se abre su detalle', () => {
    const { container } = render(<Editor />);
    const unidad = container.querySelector('.curriculo-node-unidad');
    expect(unidad).not.toBeNull();

    fireEvent.pointerDown(unidad!);
    const detalle = cajon('Detalle de');
    expect(detalle?.classList.contains('is-open')).toBe(true);
    expect(detalle?.textContent).toContain('Nodo u1');
  });
});
