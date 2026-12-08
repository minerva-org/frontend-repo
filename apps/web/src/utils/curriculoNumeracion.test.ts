import { describe, expect, it } from 'vitest';
import { etiquetaTema, etiquetaUnidad, numerarArbol } from './curriculoNumeracion';

describe('curriculoNumeracion', () => {
  it('antepone el número de unidad y de tema', () => {
    expect(etiquetaUnidad('Pilas y colas', 2)).toBe('Unidad 2 · Pilas y colas');
    expect(etiquetaTema('Colas', 1, 2)).toBe('2.1 Colas');
  });

  it('no repite el número si el nombre ya lo trae', () => {
    expect(etiquetaUnidad('Unidad 2: Pilas', 2)).toBe('Unidad 2: Pilas');
    expect(etiquetaTema('2.1 Colas', 1, 2)).toBe('2.1 Colas');
    expect(etiquetaUnidad('Pilas', undefined)).toBe('Pilas');
  });

  it('numera el árbol por posición', () => {
    const prefijos = numerarArbol({
      id: 'm', tipo: 'materia', nombre: 'Materia',
      hijos: [
        { id: 'u1', tipo: 'unidad', nombre: 'Intro', hijos: [] },
        {
          id: 'u2', tipo: 'unidad', nombre: 'Estructuras',
          hijos: [
            { id: 't1', tipo: 'tema', nombre: 'Pilas', hijos: [] },
            { id: 't2', tipo: 'tema', nombre: 'Colas', hijos: [] },
          ],
        },
      ],
    });
    expect(prefijos.get('u1')).toBe('Unidad 1');
    expect(prefijos.get('u2')).toBe('Unidad 2');
    expect(prefijos.get('t2')).toBe('2.2');
  });
});
