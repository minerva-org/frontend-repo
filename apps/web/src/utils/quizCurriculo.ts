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
