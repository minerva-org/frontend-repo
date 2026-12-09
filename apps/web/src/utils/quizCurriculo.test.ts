import { describe, expect, it } from 'vitest';
import type { CurriculoGrupoCatalogo } from '../types/QuizTypes';
import {
  conceptosConContenido,
  mapearCurriculoQuiz,
  poolContenidoQuiz,
  promptConSubtemas,
} from './quizCurriculo';

describe('conceptosConContenido', () => {
  const concepto = (id: string, activo: boolean, contenidos: Array<{ id: string; descripcion: string }>) => ({
    id,
    nombre: id,
    idTemaGrupo: 'TG-1',
    activo,
    contenidos,
  });
  const curriculoCon = (conceptos: ReturnType<typeof concepto>[], temaActivo = true): CurriculoGrupoCatalogo => ({
    idGrupo: 'GRP-1',
    unidades: [{
      id: 'UG-1',
      nombre: 'Unidad',
      activo: true,
      temas: [{ id: 'TG-1', nombre: 'Tema', idUnidadGrupo: 'UG-1', activo: temaActivo, conceptos }],
    }],
    fuentes: [],
  });

  // Input: un concepto con contenido, uno vacío y uno inactivo con contenido.
  // Resultado esperado: solo cuenta el activo con contenido (habilita el botón).
  it('cuenta solo conceptos activos con contenido', () => {
    const result = conceptosConContenido(curriculoCon([
      concepto('C1', true, [{ id: 'K1', descripcion: 'Definición' }]),
      concepto('C2', true, []),
      concepto('C3', false, [{ id: 'K2', descripcion: 'Otro' }]),
    ]));

    expect(result.map((item) => item.id)).toEqual(['C1']);
  });

  // Input: ningún concepto tiene contenido, o su tema está inactivo.
  // Resultado esperado: lista vacía (deshabilita caja de texto y botón).
  it('queda vacío cuando no hay contenido utilizable', () => {
    expect(conceptosConContenido(curriculoCon([concepto('C1', true, [])]))).toEqual([]);
    expect(conceptosConContenido(curriculoCon(
      [concepto('C1', true, [{ id: 'K1', descripcion: 'x' }])], false,
    ))).toEqual([]);
  });
});

describe('mapearCurriculoQuiz', () => {
  // Input: currículo válido con unidad, tema y concepto activos.
  // Resultado esperado: genera catálogos asociados por ID.
  it('convierte el currículo completo del grupo', () => {
    const curriculo: CurriculoGrupoCatalogo = {
      idGrupo: 'GRP-1',
      unidades: [{
        id: 'UG-1',
        nombre: 'Unidad',
        idMateria: 'MAT-1',
        activo: true,
        temas: [{
          id: 'TG-1',
          nombre: 'Tema',
          idUnidadGrupo: 'UG-1',
          activo: true,
          conceptos: [{
            id: 'CG-1',
            nombre: 'Concepto',
            idTemaGrupo: 'TG-1',
            activo: true,
            contenidos: [],
          }],
        }],
      }],
      fuentes: [],
    };

    const result = mapearCurriculoQuiz(curriculo);

    expect(result.unidades).toEqual([{
      id: 'UG-1',
      nombre: 'Unidad',
      idMateria: 'MAT-1',
      numero: 1,
    }]);
    expect(result.temas[0]).toEqual({
      id: 'TG-1',
      nombre: 'Tema',
      unidadId: 'UG-1',
      numero: 1,
      numeroUnidad: 1,
    });
    expect(result.conceptos[0]).toEqual({
      id: 'CG-1',
      nombre: 'Concepto',
      temaId: 'TG-1',
      idConceptoOrigen: undefined,
    });
  });

  // Input: unidades, temas o conceptos inactivos.
  // Resultado esperado: excluye nodos inactivos.
  it('filtra nodos inactivos', () => {
    const curriculo: CurriculoGrupoCatalogo = {
      idGrupo: 'GRP-1',
      unidades: [{
        id: 'UG-1',
        nombre: 'Unidad activa',
        activo: true,
        temas: [{
          id: 'TG-1',
          nombre: 'Tema inactivo',
          idUnidadGrupo: 'UG-1',
          activo: false,
          conceptos: [{
            id: 'CG-1',
            nombre: 'Concepto',
            idTemaGrupo: 'TG-1',
            activo: true,
            contenidos: [],
          }],
        }],
      }],
      fuentes: [],
    };

    const result = mapearCurriculoQuiz(curriculo);

    expect(result.unidades).toHaveLength(1);
    expect(result.temas).toHaveLength(0);
    expect(result.conceptos).toHaveLength(0);
  });

  // Input: currículo sin unidades.
  // Resultado esperado: catálogos vacíos.
  it('devuelve catálogos vacíos sin unidades', () => {
    const result = mapearCurriculoQuiz({
      idGrupo: 'GRP-1',
      unidades: [],
      fuentes: [],
    });

    expect(result).toEqual({
      unidades: [],
      temas: [],
      conceptos: [],
    });
  });

  it('conserva la relacion del concepto de grupo con su concepto base', () => {
    const curriculo: CurriculoGrupoCatalogo = {
      idGrupo: 'GRP-1',
      unidades: [{
        id: 'UG-1',
        nombre: 'Unidad',
        activo: true,
        temas: [{
          id: 'TG-1',
          nombre: 'Tema',
          idUnidadGrupo: 'UG-1',
          activo: true,
          conceptos: [{
            id: 'CG-1',
            nombre: 'Concepto',
            idTemaGrupo: 'TG-1',
            idConceptoOrigen: 'CON-1',
            activo: true,
            contenidos: [],
          }],
        }],
      }],
      fuentes: [],
    };

    const result = mapearCurriculoQuiz(curriculo);

    expect(result.conceptos[0]).toEqual({
      id: 'CG-1',
      nombre: 'Concepto',
      temaId: 'TG-1',
      idConceptoOrigen: 'CON-1',
    });
  });
});

describe('poolContenidoQuiz y promptConSubtemas', () => {
  const con = [{ id: 'K', descripcion: 'x' }];
  const curriculo: CurriculoGrupoCatalogo = {
    idGrupo: 'G',
    unidades: [
      {
        id: 'U1', nombre: 'Estructuras', numero: 1, activo: true,
        temas: [
          {
            id: 'T1', nombre: 'Pilas', numero: 1, idUnidadGrupo: 'U1', activo: true,
            conceptos: [
              { id: 'C1', nombre: 'Push', idTemaGrupo: 'T1', activo: true, contenidos: con },
              { id: 'C2', nombre: 'Pop', idTemaGrupo: 'T1', activo: true, contenidos: [] },
            ],
          },
          {
            id: 'T2', nombre: 'Colas', numero: 2, idUnidadGrupo: 'U1', activo: true,
            conceptos: [{ id: 'C3', nombre: 'Enqueue', idTemaGrupo: 'T2', activo: true, contenidos: [] }],
          },
        ],
      },
      {
        id: 'U2', nombre: 'Grafos', numero: 2, activo: true,
        temas: [{
          id: 'T3', nombre: 'BFS', numero: 1, idUnidadGrupo: 'U2', activo: true,
          conceptos: [{ id: 'C4', nombre: 'Cola', idTemaGrupo: 'T3', activo: false, contenidos: con }],
        }],
      },
    ],
    fuentes: [],
  };

  // Input: U1 con un tema con contenido y otro sin; U2 solo con un subtema inactivo.
  // Resultado esperado: solo U1 › 1.1 Pilas › Push.
  it('deja solo unidades, temas y subtemas activos con contenido, numerados', () => {
    expect(poolContenidoQuiz(curriculo)).toEqual([{
      id: 'U1',
      etiqueta: 'Unidad 1 · Estructuras',
      temas: [{ id: 'T1', etiqueta: '1.1 Pilas', subtemas: [{ id: 'C1', nombre: 'Push' }] }],
    }]);
  });

  it('agrega los subtemas elegidos al prompt con sus nombres exactos', () => {
    expect(promptConSubtemas('  5 preguntas ', ['Push', 'Pop']))
      .toBe('5 preguntas\nIncluye solo estos subtemas: Push, Pop.');
    expect(promptConSubtemas('', ['Push'])).toBe('Incluye solo el subtema: Push.');
    expect(promptConSubtemas('Hola', [])).toBe('Hola');
  });
});
