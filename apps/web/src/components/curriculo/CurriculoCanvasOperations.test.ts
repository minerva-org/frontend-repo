import { describe, expect, it } from 'vitest';
import type { NodoCurricular } from '../../types/CurriculoCanvasTypes.ts';
import {
  coberturaContenidoCurriculo,
  descripcionCobertura,
  hasUnsavedCurriculoChanges,
  isUnsavedCurriculoContent,
} from './CurriculoCanvasOperations.ts';
import {
  buildTree,
  content,
  node,
  nodeById as find,
} from './curriculoTestFixtures.ts';

describe('hasUnsavedCurriculoChanges', () => {
  // Input: árbol sin ningún cambio.
  // Resultado esperado: ningún nodo se marca.
  it('no marca nada cuando el árbol está limpio', () => {
    const tree = buildTree();
    for (const id of ['MAT', 'UNI-1', 'TEM-1', 'CON-1', 'UNI-2']) {
      expect(hasUnsavedCurriculoChanges(find(tree, id))).toBe(false);
    }
  });

  // Input: un concepto modificado.
  // Resultado esperado: el concepto y todos sus ancestros se marcan; el resto no.
  it('marca el concepto cambiado y todos sus padres hasta la materia', () => {
    const tree = buildTree({ revisionEstado: 'modificado' });

    expect(hasUnsavedCurriculoChanges(find(tree, 'CON-1'))).toBe(true);
    expect(hasUnsavedCurriculoChanges(find(tree, 'TEM-1'))).toBe(true);
    expect(hasUnsavedCurriculoChanges(find(tree, 'UNI-1'))).toBe(true);
    expect(hasUnsavedCurriculoChanges(tree)).toBe(true);

    expect(hasUnsavedCurriculoChanges(find(tree, 'CON-2'))).toBe(false);
    expect(hasUnsavedCurriculoChanges(find(tree, 'TEM-2'))).toBe(false);
    expect(hasUnsavedCurriculoChanges(find(tree, 'UNI-2'))).toBe(false);
  });

  // Input: contenido nuevo agregado a un concepto.
  // Resultado esperado: se propaga igual que un cambio del propio nodo.
  it('marca los ancestros cuando solo cambió el contenido de un concepto', () => {
    const tree = buildTree({ contenido: [content('TEMP-1', 'pendiente_revision')] });

    expect(hasUnsavedCurriculoChanges(find(tree, 'CON-1'))).toBe(true);
    expect(hasUnsavedCurriculoChanges(find(tree, 'UNI-1'))).toBe(true);
    expect(hasUnsavedCurriculoChanges(find(tree, 'UNI-2'))).toBe(false);
  });

  // Input: nodo con id temporal aunque su estado diga original.
  // Resultado esperado: se considera sin guardar.
  it('trata los ids temporales como cambios sin guardar', () => {
    const tree = node('MAT', 'materia', [
      node('UNI-1', 'unidad', [node('TEMP-abc', 'tema')]),
    ]);

    expect(hasUnsavedCurriculoChanges(find(tree, 'TEMP-abc'))).toBe(true);
    expect(hasUnsavedCurriculoChanges(find(tree, 'UNI-1'))).toBe(true);
  });

  // Input: estados nuevo y pendiente_revision en un tema.
  // Resultado esperado: ambos cuentan como cambios.
  it('reconoce todos los estados distintos de original', () => {
    expect(hasUnsavedCurriculoChanges(node('T', 'tema', [], { revisionEstado: 'nuevo' }))).toBe(true);
    expect(hasUnsavedCurriculoChanges(node('T', 'tema', [], { revisionEstado: 'pendiente_revision' }))).toBe(true);
  });

  // Input: nodos sin hijos ni contenido definidos (datos incompletos).
  // Resultado esperado: no falla.
  it('tolera nodos sin hijos o contenido', () => {
    const incomplete = { id: 'X', tipo: 'tema', nombre: 'X', origen: 'materia', revisionEstado: 'original' } as unknown as NodoCurricular;

    expect(hasUnsavedCurriculoChanges(incomplete)).toBe(false);
  });
});

describe('isUnsavedCurriculoContent', () => {
  it('detecta contenido nuevo, modificado o temporal', () => {
    expect(isUnsavedCurriculoContent(content('C-1'))).toBe(false);
    expect(isUnsavedCurriculoContent(content('C-1', 'nuevo'))).toBe(true);
    expect(isUnsavedCurriculoContent(content('C-1', 'modificado'))).toBe(true);
    expect(isUnsavedCurriculoContent(content('TEMP-1'))).toBe(true);
  });
});

describe('coberturaContenidoCurriculo', () => {
  // Input: solo CON-1 tiene contenido (TEM-1 tiene CON-1 y CON-2).
  // Resultado esperado: el tema es parcial, la unidad 1 cuenta 1 de 3 y la unidad 2 no tiene.
  it('cuenta los subtemas con contenido bajo cada nodo', () => {
    const tree = buildTree({ contenido: [content('C1')] });
    expect(coberturaContenidoCurriculo(find(tree, 'TEM-1')))
      .toEqual({ conContenido: 1, total: 2, nivel: 'parcial' });
    expect(coberturaContenidoCurriculo(find(tree, 'UNI-1')))
      .toEqual({ conContenido: 1, total: 3, nivel: 'parcial' });
    expect(coberturaContenidoCurriculo(find(tree, 'UNI-2')).nivel).toBe('ninguna');
    expect(coberturaContenidoCurriculo(find(tree, 'CON-1')).nivel).toBe('completa');
    expect(descripcionCobertura(find(tree, 'UNI-1'))).toBe('1 de 3 subtemas con contenido');
    expect(descripcionCobertura(find(tree, 'CON-2'))).toBe('Sin contenido');
  });

  it('distingue un nodo sin subtemas', () => {
    const vacio = node('UNI-X', 'unidad');
    expect(coberturaContenidoCurriculo(vacio).nivel).toBe('sin_subtemas');
    expect(descripcionCobertura(vacio)).toBe('Sin subtemas');
  });
});
