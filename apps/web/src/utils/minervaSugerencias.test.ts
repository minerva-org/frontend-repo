import { describe, expect, it } from 'vitest';
import { sugerenciasMinerva, textosMinerva } from './minervaSugerencias';

describe('sugerenciasMinerva', () => {
  it('usa análisis por defecto', () => {
    expect(sugerenciasMinerva('GRUPO')[0]).toBe('Interpreta el desempeño actual del grupo.');
    expect(textosMinerva().pregunta).toBe('¿Qué deseas analizar?');
  });

  it('cambia a preguntas de planeación en esa pantalla', () => {
    const sugerencias = sugerenciasMinerva('GRUPO', 'PLANEACION');
    expect(sugerencias).toHaveLength(3);
    expect(sugerencias[0]).toMatch(/reforzar/);
    expect(textosMinerva('PLANEACION').subtitulo).toBe('Planeación didáctica');
  });
});
