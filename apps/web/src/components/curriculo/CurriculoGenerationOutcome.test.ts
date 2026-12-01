import { describe, expect, it } from 'vitest';
import {
  countNewCurriculoContents,
  describeAddedCurriculoContent,
  evaluateCurriculoGeneration,
} from './CurriculoGenerationOutcome.ts';
import { buildTree, content, nodeById } from './curriculoTestFixtures.ts';

describe('countNewCurriculoContents', () => {
  // Input: el árbol de salida agrega contenido en dos conceptos.
  // Resultado esperado: cuenta contenidos y conceptos distintos.
  it('cuenta el contenido agregado y los conceptos afectados', () => {
    const before = buildTree({ contenido: [content('OLD-1')] });
    const after = buildTree({
      contenido: [content('OLD-1'), content('TEMP-1'), content('TEMP-2')],
    });
    nodeById(after, 'CON-3').contenido = [content('TEMP-3')];

    expect(countNewCurriculoContents(before, after)).toEqual({ contenidos: 3, conceptos: 2 });
  });

  // Input: salida idéntica a la entrada.
  // Resultado esperado: cero.
  it('devuelve cero cuando no hay contenido nuevo', () => {
    const before = buildTree({ contenido: [content('OLD-1')] });
    const after = buildTree({ contenido: [content('OLD-1')] });

    expect(countNewCurriculoContents(before, after)).toEqual({ contenidos: 0, conceptos: 0 });
  });

  // Input: contenido que ya existía pero se movió a otro concepto.
  // Resultado esperado: no se cuenta como agregado (se identifica por id).
  it('no cuenta contenido existente aunque cambie de lugar', () => {
    const before = buildTree({ contenido: [content('OLD-1')] });
    const after = buildTree();
    nodeById(after, 'CON-2').contenido = [content('OLD-1')];

    expect(countNewCurriculoContents(before, after).contenidos).toBe(0);
  });

  // Input: árboles sin contenido.
  // Resultado esperado: cero sin errores.
  it('maneja árboles sin contenido', () => {
    expect(countNewCurriculoContents(buildTree(), buildTree())).toEqual({ contenidos: 0, conceptos: 0 });
  });
});

describe('describeAddedCurriculoContent', () => {
  it('usa singular cuando hay un contenido en un concepto', () => {
    expect(describeAddedCurriculoContent({ contenidos: 1, conceptos: 1 }))
      .toBe('Se agregó 1 contenido en 1 concepto.');
  });

  it('usa plural cuando hay varios', () => {
    expect(describeAddedCurriculoContent({ contenidos: 7, conceptos: 3 }))
      .toBe('Se agregaron 7 contenidos en 3 conceptos.');
  });

  it('combina singular y plural correctamente', () => {
    expect(describeAddedCurriculoContent({ contenidos: 2, conceptos: 1 }))
      .toBe('Se agregaron 2 contenidos en 1 concepto.');
  });
});

describe('evaluateCurriculoGeneration', () => {
  const current = buildTree();
  const generated = () => buildTree({ contenido: [content('TEMP-1', 'pendiente_revision')] });

  // Input: resultado con contenido nuevo y sin errores del servidor.
  // Resultado esperado: se aplica el árbol y el aviso es de éxito con el conteo.
  it('aplica el árbol y avisa cuánto contenido se agregó', () => {
    const outcome = evaluateCurriculoGeneration(current, { arbol: generated(), errores: [] });

    expect(outcome.aplicar).toBe(true);
    if (!outcome.aplicar) return;
    expect(outcome.tipo).toBe('exito');
    expect(outcome.mensaje).toBe(
      'Se agregó 1 contenido en 1 concepto. Revisa los cambios antes de Guardar.',
    );
    expect(nodeById(outcome.arbol, 'CON-1').contenido).toHaveLength(1);
  });

  // Input: contenido nuevo pero el servidor avisa de conceptos sin revisar.
  // Resultado esperado: se aplica, como advertencia, y se añade el aviso.
  it('conserva el resultado parcial como advertencia', () => {
    const outcome = evaluateCurriculoGeneration(current, {
      arbol: generated(),
      errores: [{ mensaje: 'No pudimos revisar 2 conceptos por un problema temporal.' }],
    });

    expect(outcome.aplicar).toBe(true);
    if (!outcome.aplicar) return;
    expect(outcome.tipo).toBe('advertencia');
    expect(outcome.mensaje).toContain('Se agregó 1 contenido en 1 concepto.');
    expect(outcome.mensaje).toContain('No pudimos revisar 2 conceptos');
  });

  // Input: el servidor no encontró información; el árbol llega sin cambios.
  // Resultado esperado: no se aplica y se muestra el mensaje del servidor.
  it('muestra el mensaje del servidor cuando no se agregó nada', () => {
    const outcome = evaluateCurriculoGeneration(current, {
      arbol: buildTree(),
      errores: [{ mensaje: 'No encontramos información útil.' }],
    });

    expect(outcome).toEqual({ aplicar: false, mensaje: 'No encontramos información útil.' });
  });

  // Input: resultado vacío, sin árbol ni errores.
  // Resultado esperado: no se aplica y se usa un mensaje genérico claro.
  it('usa un mensaje genérico si no hay árbol ni errores', () => {
    for (const result of [null, {}, { arbol: 'texto' }, { errores: [] }]) {
      const outcome = evaluateCurriculoGeneration(current, result);

      expect(outcome.aplicar).toBe(false);
      expect(outcome.mensaje).toBe(
        'Las fuentes no aportaron información nueva a los conceptos del currículo.',
      );
    }
  });

  // Input: errores con mensajes vacíos o sin texto.
  // Resultado esperado: se ignoran; no se muestra un aviso en blanco.
  it('ignora errores sin mensaje', () => {
    const outcome = evaluateCurriculoGeneration(current, {
      arbol: generated(),
      errores: [{ mensaje: '   ' }, {}],
    });

    expect(outcome.aplicar).toBe(true);
    if (outcome.aplicar) expect(outcome.tipo).toBe('exito');
  });

  // Input: el árbol de salida no es el mismo objeto que el actual.
  // Resultado esperado: se devuelve una copia, no el objeto del servidor.
  it('devuelve una copia del árbol recibido', () => {
    const source = generated();
    const outcome = evaluateCurriculoGeneration(current, { arbol: source });

    expect(outcome.aplicar).toBe(true);
    if (outcome.aplicar) expect(outcome.arbol).not.toBe(source);
  });
});
