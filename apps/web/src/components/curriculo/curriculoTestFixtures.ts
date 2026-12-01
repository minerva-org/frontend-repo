import type {
  ContenidoCurricular,
  NodoCurricular,
} from '../../types/CurriculoCanvasTypes.ts';
import { findCurriculoNode } from './CurriculoCanvasOperations.ts';

export function content(
  id: string,
  revisionEstado: ContenidoCurricular['revisionEstado'] = 'original',
): ContenidoCurricular {
  return { id, descripcion: `Contenido ${id}`, origen: 'ia', revisionEstado };
}

export function node(
  id: string,
  tipo: NodoCurricular['tipo'],
  hijos: NodoCurricular[] = [],
  overrides: Partial<NodoCurricular> = {},
): NodoCurricular {
  return {
    id,
    tipo,
    nombre: id,
    origen: 'materia',
    revisionEstado: 'original',
    contenido: [],
    hijos,
    ...overrides,
  };
}

/** MAT > UNI-1 > (TEM-1 > CON-1, CON-2) y TEM-2 > CON-3; UNI-2 > TEM-3 > CON-4. */
export function buildTree(conceptOverrides: Partial<NodoCurricular> = {}) {
  return node('MAT', 'materia', [
    node('UNI-1', 'unidad', [
      node('TEM-1', 'tema', [
        node('CON-1', 'concepto', [], conceptOverrides),
        node('CON-2', 'concepto'),
      ]),
      node('TEM-2', 'tema', [node('CON-3', 'concepto')]),
    ]),
    node('UNI-2', 'unidad', [node('TEM-3', 'tema', [node('CON-4', 'concepto')])]),
  ]);
}

export function nodeById(root: NodoCurricular, id: string): NodoCurricular {
  const found = findCurriculoNode(root, id);
  if (!found) throw new Error(`No existe ${id}`);
  return found;
}
