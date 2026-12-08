/**
 * Numeración visible del currículo: "Unidad 2" para unidades y "2.1" para temas.
 * Si el nombre ya trae su número ("Unidad 2: Pilas", "2.1 Colas") no se repite.
 */

const UNIDAD_NUMERADA = /^\s*unidad\s+(\d+|[ivx]+)\b/i;
const TEMA_NUMERADO = /^\s*\d+(\.\d+)+\b/;

export function numeroUnidad(numero: number | null | undefined): string | undefined {
  return numero && numero > 0 ? `Unidad ${numero}` : undefined;
}

export function numeroTema(
  numeroUnidadPadre: number | null | undefined,
  numero: number | null | undefined,
): string | undefined {
  if (!numero || numero <= 0) return undefined;
  return numeroUnidadPadre && numeroUnidadPadre > 0
    ? `${numeroUnidadPadre}.${numero}`
    : `${numero}`;
}

/** Etiqueta para listas y selectores: "Unidad 2 · Pilas". */
export function etiquetaUnidad(nombre: string, numero?: number | null): string {
  const prefijo = numeroUnidad(numero);
  if (!prefijo || UNIDAD_NUMERADA.test(nombre)) return nombre;
  return `${prefijo} · ${nombre}`;
}

/** Etiqueta para listas y selectores: "2.1 Colas". */
export function etiquetaTema(
  nombre: string,
  numero?: number | null,
  numeroUnidadPadre?: number | null,
): string {
  const prefijo = numeroTema(numeroUnidadPadre, numero);
  if (!prefijo || TEMA_NUMERADO.test(nombre)) return nombre;
  return `${prefijo} ${nombre}`;
}

interface NodoNumerable {
  id: string;
  tipo: string;
  nombre: string;
  hijos?: NodoNumerable[];
}

/**
 * Prefijo visible de cada unidad y tema según su posición actual en el árbol
 * (el backend persiste ese mismo orden). Devuelve id → "Unidad 2" / "2.1".
 */
export function numerarArbol(raiz: NodoNumerable): Map<string, string> {
  const prefijos = new Map<string, string>();
  (raiz.hijos ?? [])
    .filter((unidad) => unidad.tipo === 'unidad')
    .forEach((unidad, indiceUnidad) => {
      const numero = indiceUnidad + 1;
      const prefijo = prefijoNodo('unidad', unidad.nombre, numero);
      if (prefijo) prefijos.set(unidad.id, prefijo);
      (unidad.hijos ?? [])
        .filter((tema) => tema.tipo === 'tema')
        .forEach((tema, indiceTema) => {
          const prefijoTema = prefijoNodo('tema', tema.nombre, indiceTema + 1, numero);
          if (prefijoTema) prefijos.set(tema.id, prefijoTema);
        });
    });
  return prefijos;
}

/** Prefijo para el nodo del canvas, o undefined si el nombre ya lo incluye. */
export function prefijoNodo(
  tipo: string,
  nombre: string,
  numero?: number | null,
  numeroUnidadPadre?: number | null,
): string | undefined {
  if (tipo === 'unidad') {
    return UNIDAD_NUMERADA.test(nombre) ? undefined : numeroUnidad(numero);
  }
  if (tipo === 'tema') {
    return TEMA_NUMERADO.test(nombre) ? undefined : numeroTema(numeroUnidadPadre, numero);
  }
  return undefined;
}
