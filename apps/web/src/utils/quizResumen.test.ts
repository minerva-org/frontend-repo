import { describe, expect, it } from 'vitest';
import { esPromptFueraDeAlcance, mensajeAdvertenciaQuiz } from './quizResumen';

const base = {
  solicitadas: 20,
  planificadas: 12,
  generadas: 12,
  limiteAplicado: false,
  advertencias: ['Solo hay contenido para 12 de 20 preguntas en Unidad 2.'],
  distribucion: [],
};

describe('mensajeAdvertenciaQuiz', () => {
  it('resume lo generado y las advertencias', () => {
    expect(mensajeAdvertenciaQuiz(base)).toBe(
      'Se generaron 12 de 20 preguntas solicitadas. Solo hay contenido para 12 de 20 preguntas en Unidad 2.',
    );
  });

  it('no avisa si no hay advertencias', () => {
    expect(mensajeAdvertenciaQuiz({ ...base, advertencias: [] })).toBeNull();
    expect(mensajeAdvertenciaQuiz(null)).toBeNull();
  });

  it('con tope aplicado compara contra el máximo', () => {
    expect(mensajeAdvertenciaQuiz({
      ...base,
      solicitadas: 50,
      planificadas: 30,
      generadas: 30,
      limiteAplicado: true,
      advertencias: ['Se solicitaron 50 preguntas; el máximo por quiz es 30.'],
    })).toBe('Se generaron 30 preguntas. Se solicitaron 50 preguntas; el máximo por quiz es 30.');
  });
});

describe('esPromptFueraDeAlcance', () => {
  it('detecta el rechazo del filtro de alcance', () => {
    expect(esPromptFueraDeAlcance({
      estado: 'ERROR',
      error: 'Esa solicitud no corresponde a lo que puedo hacer aquí.',
      avance: { etapa: 'FUERA_DE_ALCANCE', actual: null, total: null, advertencias: [] },
    })).toBe(true);
  });

  it('no confunde un error común con orientación', () => {
    expect(esPromptFueraDeAlcance({
      estado: 'ERROR',
      error: 'La inteligencia artificial tardó demasiado en responder.',
      avance: { etapa: 'GENERANDO', actual: 3, total: 10, advertencias: [] },
    })).toBe(false);
    expect(esPromptFueraDeAlcance(null)).toBe(false);
  });
});
