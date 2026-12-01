import type { NodoCurricular } from '../../types/CurriculoCanvasTypes.ts';
import { cloneCurriculoTree } from './CurriculoCanvasOperations.ts';

export interface AddedCurriculoContent {
  contenidos: number;
  conceptos: number;
}

export interface CurriculoGenerationResult {
  arbol?: unknown;
  errores?: Array<{ mensaje?: string }>;
}

export type CurriculoGenerationOutcome =
  | { aplicar: false; mensaje: string }
  | {
      aplicar: true;
      arbol: NodoCurricular;
      tipo: 'exito' | 'advertencia';
      mensaje: string;
    };

const NO_NEW_CONTENT_MESSAGE =
  'Las fuentes no aportaron información nueva a los conceptos del currículo.';

/** Cuenta el contenido de `after` que no existía en `before` (por id). */
export function countNewCurriculoContents(
  before: NodoCurricular,
  after: NodoCurricular,
): AddedCurriculoContent {
  const existing = new Set<string>();
  const collect = (node: NodoCurricular) => {
    (node.contenido ?? []).forEach((item) => existing.add(item.id));
    (node.hijos ?? []).forEach(collect);
  };
  collect(before);

  const added: AddedCurriculoContent = { contenidos: 0, conceptos: 0 };
  const count = (node: NodoCurricular) => {
    const fresh = (node.contenido ?? []).filter(
      (item) => !existing.has(item.id),
    ).length;
    if (fresh > 0) {
      added.contenidos += fresh;
      added.conceptos += 1;
    }
    (node.hijos ?? []).forEach(count);
  };
  count(after);
  return added;
}

export function describeAddedCurriculoContent(
  added: AddedCurriculoContent,
): string {
  const contenidos = added.contenidos === 1
    ? '1 contenido'
    : `${added.contenidos} contenidos`;
  const conceptos = added.conceptos === 1
    ? '1 concepto'
    : `${added.conceptos} conceptos`;
  return `Se ${added.contenidos === 1 ? 'agregó' : 'agregaron'} ${contenidos} en ${conceptos}.`;
}

/**
 * Decide qué hacer con el resultado de la generación: aplicar el árbol (con un
 * aviso si hubo conceptos sin revisar) o mostrar un error si no aportó nada.
 */
export function evaluateCurriculoGeneration(
  current: NodoCurricular,
  resultado: CurriculoGenerationResult | null,
): CurriculoGenerationOutcome {
  const serverMessage = resultado?.errores?.find(
    (item) => typeof item.mensaje === 'string' && item.mensaje.trim(),
  )?.mensaje;
  const generated =
    resultado?.arbol && typeof resultado.arbol === 'object'
      ? cloneCurriculoTree(resultado.arbol as NodoCurricular)
      : null;
  const added = generated
    ? countNewCurriculoContents(current, generated)
    : { contenidos: 0, conceptos: 0 };

  if (!generated || added.contenidos === 0) {
    return { aplicar: false, mensaje: serverMessage ?? NO_NEW_CONTENT_MESSAGE };
  }
  return {
    aplicar: true,
    arbol: generated,
    tipo: serverMessage ? 'advertencia' : 'exito',
    mensaje: [
      describeAddedCurriculoContent(added),
      'Revisa los cambios antes de Guardar.',
      serverMessage,
    ].filter(Boolean).join(' '),
  };
}
