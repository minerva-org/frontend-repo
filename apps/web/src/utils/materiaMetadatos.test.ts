import { describe, expect, it } from 'vitest';
import {
  normalizarNombreMateria,
  validarMetadatosMateria,
} from './materiaMetadatos.ts';
import type { Materia } from '../types/types.ts';

describe('materiaMetadatos', () => {
  it('normaliza acentos, mayúsculas y espacios', () => {
    expect(normalizarNombreMateria('  Administración   de Redes  '))
      .toBe('administracion de redes');
  });

  it('detecta nombre duplicado ignorando acentos y mayúsculas', () => {
    const materias: Materia[] = [{
      id: 'MAT-1',
      nombre: 'Administración de Redes',
      prefijo: 'ADR1',
      planEstudioId: '',
    }];

    expect(validarMetadatosMateria(
      materias,
      null,
      'Administracion de redes',
      'ADR2',
    )).toContain('nombre');
  });

  it('detecta prefijo final duplicado', () => {
    const materias: Materia[] = [{
      id: 'MAT-1',
      nombre: 'Administración de Redes',
      prefijo: 'ADR1',
      planEstudioId: '',
    }];

    expect(validarMetadatosMateria(
      materias,
      null,
      'Redes Avanzadas',
      'ADR1',
    )).toContain('prefijo');
  });

  it('permite conservar nombre y prefijo al editar la misma materia', () => {
    const materia: Materia = {
      id: 'MAT-1',
      nombre: 'Administración de Redes',
      prefijo: 'ADR1',
      planEstudioId: '',
    };

    expect(validarMetadatosMateria(
      [materia],
      materia,
      materia.nombre,
      materia.prefijo,
    )).toBeNull();
  });
});
