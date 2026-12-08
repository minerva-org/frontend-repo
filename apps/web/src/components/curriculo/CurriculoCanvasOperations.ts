import type {
  ContenidoCurricular,
  NodoCurricular,
} from '../../types/CurriculoCanvasTypes.ts';

const TEMPORARY_ID_PREFIX = 'TEMP-';

export function isUnsavedCurriculoContent(
  item: ContenidoCurricular,
): boolean {
  return item.id.startsWith(TEMPORARY_ID_PREFIX)
    || item.revisionEstado !== 'original';
}

/**
 * Un nodo tiene cambios sin guardar si él, su contenido o cualquiera de sus
 * descendientes cambió; así los padres se marcan hasta la materia.
 */
export function hasUnsavedCurriculoChanges(node: NodoCurricular): boolean {
  if (node.id.startsWith(TEMPORARY_ID_PREFIX)
    || node.revisionEstado !== 'original') {
    return true;
  }
  if ((node.contenido ?? []).some(isUnsavedCurriculoContent)) return true;
  return (node.hijos ?? []).some(hasUnsavedCurriculoChanges);
}

export function cloneCurriculoTree(node: NodoCurricular): NodoCurricular {
  return {
    ...node,
    contenido: (node.contenido ?? []).map((item) => ({ ...item })),
    hijos: (node.hijos ?? []).map(cloneCurriculoTree),
  };
}

export function findCurriculoNode(
  node: NodoCurricular,
  id: string,
): NodoCurricular | null {
  if (node.id === id) return node;
  for (const child of node.hijos ?? []) {
    const found = findCurriculoNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findCurriculoParent(
  root: NodoCurricular,
  id: string,
): NodoCurricular | null {
  for (const child of root.hijos ?? []) {
    if (child.id === id) return root;
    const found = findCurriculoParent(child, id);
    if (found) return found;
  }
  return null;
}

export function renameCurriculoNode(
  node: NodoCurricular,
  id: string,
  name: string,
): NodoCurricular {
  if (node.id === id) {
    return { ...node, nombre: name, revisionEstado: 'modificado' };
  }
  return {
    ...node,
    hijos: (node.hijos ?? []).map((child) =>
      renameCurriculoNode(child, id, name),
    ),
  };
}

export function removeCurriculoNode(
  tree: NodoCurricular,
  nodeId: string,
): NodoCurricular {
  if (tree.id === nodeId) return cloneCurriculoTree(tree);

  const removeFromChildren = (node: NodoCurricular): NodoCurricular => ({
    ...node,
    hijos: (node.hijos ?? [])
      .filter((child) => child.id !== nodeId)
      .map(removeFromChildren),
  });

  return removeFromChildren(cloneCurriculoTree(tree));
}

export function moveCurriculoNode(
  tree: NodoCurricular,
  nodeId: string,
  parentId: string,
): NodoCurricular {
  let moved: NodoCurricular | null = null;

  const remove = (node: NodoCurricular): NodoCurricular => ({
    ...node,
    hijos: (node.hijos ?? []).filter((child) => {
      if (child.id === nodeId) {
        moved = cloneCurriculoTree(child);
        return false;
      }
      return true;
    }).map(remove),
  });

  const withoutMoved = remove(cloneCurriculoTree(tree));
  if (!moved) return tree;

  const add = (node: NodoCurricular): NodoCurricular => ({
    ...node,
    hijos: node.id === parentId
      ? [...(node.hijos ?? []), moved as NodoCurricular]
      : (node.hijos ?? []).map(add),
  });

  return add(withoutMoved);
}

export function isCurriculoDescendant(
  node: NodoCurricular,
  descendantId: string,
): boolean {
  return (node.hijos ?? []).some((child) =>
    child.id === descendantId
      ? true
      : isCurriculoDescendant(child, descendantId),
  );
}

export function isValidCurriculoDrop(
  dragged: NodoCurricular,
  target: NodoCurricular,
): boolean {
  if (dragged.id === target.id) return false;
  if (isCurriculoDescendant(dragged, target.id)) return false;
  if (dragged.tipo === 'concepto') return target.tipo === 'tema';
  if (dragged.tipo === 'tema') return target.tipo === 'unidad';
  if (dragged.tipo === 'unidad') return target.tipo === 'materia';
  return false;
}

export function isValidCurriculoDraftDrop(
  draft: NodoCurricular,
  target: NodoCurricular,
): boolean {
  if (draft.tipo === 'concepto') return target.tipo === 'tema';
  if (draft.tipo === 'tema') return target.tipo === 'unidad';
  if (draft.tipo === 'unidad') return target.tipo === 'materia';
  return false;
}

export function createCurriculoDraftNode(
  tipo: NodoCurricular['tipo'],
): NodoCurricular {
  return {
    id: `TEMP-${crypto.randomUUID()}`,
    tipo,
    nombre: '',
    origen: 'usuario',
    revisionEstado: 'nuevo',
    estadoConcepto: tipo === 'concepto' ? 'sin_contenido' : undefined,
    contenido: [],
    hijos: [],
  };
}

export function attachCurriculoDraftNode(
  tree: NodoCurricular,
  draft: NodoCurricular,
  parentId: string,
): NodoCurricular {
  if (tree.id === parentId) {
    return {
      ...tree,
      hijos: [...(tree.hijos ?? []), cloneCurriculoTree(draft)],
    };
  }
  return {
    ...tree,
    hijos: (tree.hijos ?? []).map((child) =>
      attachCurriculoDraftNode(child, draft, parentId),
    ),
  };
}

export function invalidCurriculoAssociationMessage(
  dragged: NodoCurricular,
  target: NodoCurricular,
): string {
  if (dragged.tipo === 'concepto') {
    return 'Un subtema solo puede asociarse a un tema. No puede colocarse directamente bajo una unidad o la materia.';
  }
  if (dragged.tipo === 'tema') {
    return 'Un tema solo puede asociarse a una unidad. No puede colocarse directamente bajo materia o subtema.';
  }
  if (dragged.tipo === 'unidad') {
    return 'Una unidad solo puede asociarse a la materia.';
  }
  return `El nodo ${dragged.nombre || dragged.tipo} no puede asociarse a ${target.nombre || target.tipo}.`;
}

export type NivelCobertura = 'completa' | 'parcial' | 'ninguna' | 'sin_subtemas';

export interface CoberturaContenido {
  /** Subtemas (hojas) del nodo que tienen al menos un contenido. */
  conContenido: number;
  /** Subtemas (hojas) bajo el nodo; un subtema se cuenta a sí mismo. */
  total: number;
  nivel: NivelCobertura;
}

/** Cuántos subtemas bajo un nodo tienen contenido relacionado. */
export function coberturaContenidoCurriculo(node: NodoCurricular): CoberturaContenido {
  let conContenido = 0;
  let total = 0;
  const visitar = (current: NodoCurricular) => {
    if (current.tipo === 'concepto') {
      total += 1;
      if ((current.contenido ?? []).length > 0) conContenido += 1;
      return;
    }
    (current.hijos ?? []).forEach(visitar);
  };
  visitar(node);
  const nivel: NivelCobertura = total === 0
    ? 'sin_subtemas'
    : conContenido === total
      ? 'completa'
      : conContenido === 0
        ? 'ninguna'
        : 'parcial';
  return { conContenido, total, nivel };
}

/** Texto para el indicador: "3 de 5 subtemas con contenido", "Con contenido", etc. */
export function descripcionCobertura(
  node: NodoCurricular,
  cobertura: CoberturaContenido = coberturaContenidoCurriculo(node),
): string {
  if (node.tipo === 'concepto') {
    return cobertura.conContenido > 0 ? 'Con contenido' : 'Sin contenido';
  }
  if (cobertura.total === 0) return 'Sin subtemas';
  return `${cobertura.conContenido} de ${cobertura.total} subtemas con contenido`;
}
