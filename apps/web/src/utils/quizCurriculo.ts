import { etiquetaTema, etiquetaUnidad } from './curriculoNumeracion';
import type {
  ConceptoCatalogo,
  CurriculoGrupoCatalogo,
  TemaCatalogo,
  UnidadCatalogo,
} from '../types/QuizTypes';

export function mapearCurriculoQuiz(curriculo: CurriculoGrupoCatalogo): {
  unidades: UnidadCatalogo[];
  temas: TemaCatalogo[];
  conceptos: ConceptoCatalogo[];
} {
  const unidadesActivas = (curriculo.unidades ?? [])
    .filter((unidad) => unidad.activo !== false);
  // El backend envía `numero`; si falta, la posición en la lista ordenada lo sustituye.
  const numeroDeUnidad = new Map(
    unidadesActivas.map((unidad, index) => [unidad.id, unidad.numero ?? index + 1]),
  );

  const unidades: UnidadCatalogo[] = unidadesActivas
    .map((unidad) => ({
      id: unidad.id,
      nombre: unidad.nombre,
      idMateria: unidad.idMateria ?? curriculo.idGrupo,
      numero: numeroDeUnidad.get(unidad.id),
    }));

  const temas: TemaCatalogo[] = unidadesActivas
    .flatMap((unidad) =>
      (unidad.temas ?? [])
        .filter((tema) => tema.activo !== false)
        .map((tema, index) => ({
          id: tema.id,
          nombre: tema.nombre,
          unidadId: unidad.id,
          numero: tema.numero ?? index + 1,
          numeroUnidad: numeroDeUnidad.get(unidad.id),
        })),
    );

  const conceptos: ConceptoCatalogo[] = (curriculo.unidades ?? [])
    .filter((unidad) => unidad.activo !== false)
    .flatMap((unidad) =>
      (unidad.temas ?? [])
        .filter((tema) => tema.activo !== false)
        .flatMap((tema) =>
          (tema.conceptos ?? [])
            .filter((concepto) => concepto.activo !== false)
            .map((concepto) => ({
              id: concepto.id,
              nombre: concepto.nombre,
              temaId: tema.id,
              idConceptoOrigen: concepto.idConceptoOrigen,
            })),
        ),
    );

  return { unidades, temas, conceptos };
}

/** Subtemas activos que tienen contenido; solo con ellos se pueden generar preguntas. */
export function conceptosConContenido(curriculo: CurriculoGrupoCatalogo) {
  return (curriculo.unidades ?? [])
    .filter((unidad) => unidad.activo !== false)
    .flatMap((unidad) =>
      (unidad.temas ?? [])
        .filter((tema) => tema.activo !== false)
        .flatMap((tema) =>
          (tema.conceptos ?? [])
            .filter((concepto) =>
              concepto.activo !== false
              && (concepto.contenidos ?? []).length > 0,
            )
            .map((concepto) => ({
              id: concepto.id,
              nombre: concepto.nombre,
              contenido: concepto.contenidos ?? [],
            })),
        ),
    );
}

export interface PoolSubtema {
  id: string;
  nombre: string;
}

export interface PoolTema {
  id: string;
  etiqueta: string;
  subtemas: PoolSubtema[];
}

export interface PoolUnidad {
  id: string;
  etiqueta: string;
  temas: PoolTema[];
}

/**
 * Árbol para elegir subtemas del quiz: solo unidades, temas y subtemas activos
 * con contenido (los demás no pueden generar preguntas). Etiquetas numeradas.
 */
export function poolContenidoQuiz(curriculo: CurriculoGrupoCatalogo): PoolUnidad[] {
  return (curriculo.unidades ?? [])
    .filter((unidad) => unidad.activo !== false)
    .map((unidad, indiceUnidad) => {
      const numeroUnidad = unidad.numero ?? indiceUnidad + 1;
      const temas = (unidad.temas ?? [])
        .filter((tema) => tema.activo !== false)
        .map((tema, indiceTema) => ({
          id: tema.id,
          etiqueta: etiquetaTema(tema.nombre, tema.numero ?? indiceTema + 1, numeroUnidad),
          subtemas: (tema.conceptos ?? [])
            .filter((concepto) =>
              concepto.activo !== false && (concepto.contenidos ?? []).length > 0)
            .map((concepto) => ({ id: concepto.id, nombre: concepto.nombre })),
        }))
        .filter((tema) => tema.subtemas.length > 0);
      return {
        id: unidad.id,
        etiqueta: etiquetaUnidad(unidad.nombre, numeroUnidad),
        temas,
      };
    })
    .filter((unidad) => unidad.temas.length > 0);
}

/**
 * Frase que se agrega al prompt con los subtemas elegidos. Los nombres van
 * exactos: el intérprete del quiz limita el alcance a los subtemas que el prompt
 * menciona literalmente.
 */
export function fraseSubtemas(nombres: string[]): string {
  if (nombres.length === 0) return '';
  return nombres.length === 1
    ? `Incluye solo el subtema: ${nombres[0]}.`
    : `Incluye solo estos subtemas: ${nombres.join(', ')}.`;
}

/** Prompt final: lo que escribió el usuario más la frase de subtemas. */
export function promptConSubtemas(prompt: string, nombres: string[]): string {
  return [prompt.trim(), fraseSubtemas(nombres)].filter(Boolean).join('\n');
}
