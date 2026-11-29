import type { Materia } from '../types/types.ts';

export function normalizarNombreMateria(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function validarMetadatosMateria(
  materias: Materia[],
  materiaActual: Materia | null | undefined,
  nombre: string,
  prefijoFinal: string,
): string | null {
  const nombreNormalizado = normalizarNombreMateria(nombre);
  const nombreChoque = materias.find((item) =>
    item.id !== materiaActual?.id
    && normalizarNombreMateria(item.nombre) === nombreNormalizado,
  );
  if (nombreChoque) {
    return `Ya existe una materia con el nombre "${nombreChoque.nombre}".`;
  }

  const prefijoChoque = materias.find((item) =>
    item.id !== materiaActual?.id
    && item.prefijo?.toUpperCase() === prefijoFinal.toUpperCase(),
  );
  if (prefijoChoque) {
    return `Ya existe una materia con el prefijo ${prefijoFinal}: "${prefijoChoque.nombre}".`;
  }
  return null;
}
