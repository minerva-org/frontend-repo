// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CurriculoDetallePanel from './CurriculoDetallePanel';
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

const unidad = nodo('u1', 'unidad');
const raiz = nodo('m', 'materia', [unidad]);

function renderPanel(onRename = vi.fn()) {
  render(
    <CurriculoDetallePanel
      root={raiz}
      selected={unidad}
      puedeEditar
      editingContentId={null}
      editingContentText=""
      estadoConcepto={() => 'sin_contenido'}
      onRename={onRename}
      onSelectNode={vi.fn()}
      onEditingContentId={vi.fn()}
      onEditingContentText={vi.fn()}
      onApplyContent={vi.fn()}
      onAddContent={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  return onRename;
}

const editar = () => fireEvent.click(screen.getByRole('button', { name: /Editar$/ }));
const campo = () => screen.getByRole('textbox', { name: 'Nombre de Nodo u1' });

afterEach(cleanup);

describe('CurriculoDetallePanel: editar el nombre desde el panel', () => {
  it('Editar convierte el nombre en un campo y Enter aplica el cambio', () => {
    const onRename = renderPanel();
    editar();
    fireEvent.change(campo(), { target: { value: '  Unidad nueva ' } });
    fireEvent.submit(campo().closest('form')!);
    expect(onRename).toHaveBeenCalledWith('u1', 'Unidad nueva');
    expect(screen.queryByRole('textbox', { name: 'Nombre de Nodo u1' })).toBeNull();
  });

  it('el botón Confirmar aplica el cambio', () => {
    const onRename = renderPanel();
    editar();
    fireEvent.change(campo(), { target: { value: 'Otra' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar/ }));
    expect(onRename).toHaveBeenCalledWith('u1', 'Otra');
  });

  it('Escape cancela sin cambios y Confirmar se desactiva con el campo vacío', () => {
    const onRename = renderPanel();
    editar();
    fireEvent.change(campo(), { target: { value: '   ' } });
    expect(screen.getByRole('button', { name: /Confirmar/ }).hasAttribute('disabled')).toBe(true);
    fireEvent.keyDown(campo(), { key: 'Escape' });
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Nodo u1' })).toBeTruthy();
  });
});
