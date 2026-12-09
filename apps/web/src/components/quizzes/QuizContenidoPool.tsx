import { useMemo, useState } from 'react';
import type { PoolSubtema, PoolUnidad } from '../../utils/quizCurriculo';
import { fraseSubtemas } from '../../utils/quizCurriculo';

interface QuizContenidoPoolProps {
  unidades: PoolUnidad[];
  /** Ids de los subtemas elegidos, en el orden en que se eligieron. */
  seleccionados: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

/**
 * Selector de subtemas para enfocar el quiz. Empieza plegado como un desplegable
 * ("Subtemas con contenido"); al abrirlo se navega unidad → tema → subtema
 * con migas de pan; los subtemas elegidos quedan como chips arriba (se pueden
 * quitar desde cualquier nivel) y se muestra la frase que se agregará al prompt.
 */
export default function QuizContenidoPool({
  unidades,
  seleccionados,
  onChange,
  disabled = false,
}: QuizContenidoPoolProps) {
  const [abierto, setAbierto] = useState(false);
  const [unidadId, setUnidadId] = useState<string | null>(null);
  const [temaId, setTemaId] = useState<string | null>(null);

  const subtemasPorId = useMemo(() => {
    const mapa = new Map<string, PoolSubtema>();
    unidades.forEach((unidad) =>
      unidad.temas.forEach((tema) =>
        tema.subtemas.forEach((subtema) => mapa.set(subtema.id, subtema))));
    return mapa;
  }, [unidades]);

  // Si el currículo cambia y la ruta ya no existe, se vuelve al nivel válido más cercano.
  const unidad = unidades.find((item) => item.id === unidadId) ?? null;
  const tema = unidad?.temas.find((item) => item.id === temaId) ?? null;
  const elegidos = seleccionados
    .map((id) => subtemasPorId.get(id))
    .filter((subtema): subtema is PoolSubtema => subtema !== undefined);
  const elegidosSet = new Set(elegidos.map((subtema) => subtema.id));

  const contarElegidos = (ids: string[]) => ids.filter((id) => elegidosSet.has(id)).length;
  const alternar = (id: string) =>
    onChange(elegidosSet.has(id)
      ? seleccionados.filter((item) => item !== id)
      : [...seleccionados, id]);

  if (unidades.length === 0) return null;

  const totalSubtemas = subtemasPorId.size;
  const todosDelTema = tema?.subtemas.every((subtema) => elegidosSet.has(subtema.id)) ?? false;

  return (
    <section className="qn-pool" aria-label="Subtemas a incluir en el quiz">
      <header className="qn-pool-header">
        <button
          type="button"
          className={`qn-pool-toggle${abierto ? ' is-abierto' : ''}`}
          onClick={() => setAbierto((actual) => !actual)}
          aria-expanded={abierto}
          aria-controls="qn-pool-panel"
        >
          <i className="bi bi-chevron-down qn-pool-toggle-icono" aria-hidden="true"></i>
          <span>Subtemas con contenido</span>
          <span className="qn-pool-conteo">
            {elegidos.length > 0 ? `${elegidos.length}/${totalSubtemas}` : totalSubtemas}
          </span>
        </button>
        {elegidos.length > 0 && (
          <button
            type="button"
            className="qn-pool-link"
            onClick={() => onChange([])}
            disabled={disabled}
          >
            Quitar todos
          </button>
        )}
      </header>

      {elegidos.length > 0 ? (
        <>
          <ul className="qn-pool-elegidos" aria-label="Subtemas elegidos">
            {elegidos.map((subtema) => (
              <li key={subtema.id} className="qn-pool-elegido">
                <span>{subtema.nombre}</span>
                <button
                  type="button"
                  onClick={() => alternar(subtema.id)}
                  disabled={disabled}
                  aria-label={`Quitar ${subtema.nombre}`}
                  title="Quitar"
                >
                  <i className="bi bi-x" aria-hidden="true"></i>
                </button>
              </li>
            ))}
          </ul>
          <small className="qn-pool-frase">
            Se agregará al prompt: <q>{fraseSubtemas(elegidos.map((subtema) => subtema.nombre))}</q>
          </small>
        </>
      ) : (
        <small className="qn-pool-ayuda">
          {abierto
            ? 'Elige subtemas para enfocar el quiz. Si no eliges ninguno, se usa todo el contenido.'
            : 'Opcional: despliega para enfocar el quiz en subtemas concretos. Sin elegir, se usa todo el contenido.'}
        </small>
      )}

      {abierto && (
      <div className="qn-pool-panel" id="qn-pool-panel">
        <nav className="qn-pool-migas" aria-label="Nivel del currículo">
          <button
            type="button"
            className={!unidad ? 'is-actual' : ''}
            onClick={() => { setUnidadId(null); setTemaId(null); }}
            aria-current={!unidad ? 'location' : undefined}
          >
            Unidades
          </button>
          {unidad && (
            <>
              <i className="bi bi-chevron-right" aria-hidden="true"></i>
              <button
                type="button"
                className={!tema ? 'is-actual' : ''}
                onClick={() => setTemaId(null)}
                aria-current={!tema ? 'location' : undefined}
              >
                {unidad.etiqueta}
              </button>
            </>
          )}
          {tema && (
            <>
              <i className="bi bi-chevron-right" aria-hidden="true"></i>
              <span className="is-actual" aria-current="location">{tema.etiqueta}</span>
            </>
          )}
        </nav>

        <div className="qn-pool-chips">
          {!unidad && unidades.map((item) => {
            const ids = item.temas.flatMap((t) => t.subtemas.map((s) => s.id));
            const n = contarElegidos(ids);
            return (
              <button
                key={item.id}
                type="button"
                className="qn-pool-chip"
                onClick={() => { setUnidadId(item.id); setTemaId(null); }}
              >
                <i className="bi bi-layers" aria-hidden="true"></i>
                <span className="qn-pool-chip-texto">{item.etiqueta}</span>
                <span className="qn-pool-conteo">{n > 0 ? `${n}/${ids.length}` : ids.length}</span>
                <i className="bi bi-chevron-right" aria-hidden="true"></i>
              </button>
            );
          })}

          {unidad && !tema && unidad.temas.map((item) => {
            const ids = item.subtemas.map((s) => s.id);
            const n = contarElegidos(ids);
            return (
              <button
                key={item.id}
                type="button"
                className="qn-pool-chip"
                onClick={() => setTemaId(item.id)}
              >
                <i className="bi bi-diagram-3" aria-hidden="true"></i>
                <span className="qn-pool-chip-texto">{item.etiqueta}</span>
                <span className="qn-pool-conteo">{n > 0 ? `${n}/${ids.length}` : ids.length}</span>
                <i className="bi bi-chevron-right" aria-hidden="true"></i>
              </button>
            );
          })}

          {tema && (
            <>
              {tema.subtemas.map((subtema) => {
                const elegido = elegidosSet.has(subtema.id);
                return (
                  <button
                    key={subtema.id}
                    type="button"
                    className={`qn-pool-chip qn-pool-chip-subtema ${elegido ? 'is-elegido' : ''}`}
                    onClick={() => alternar(subtema.id)}
                    aria-pressed={elegido}
                    disabled={disabled}
                  >
                    <i className={`bi ${elegido ? 'bi-check-circle-fill' : 'bi-plus-circle'}`} aria-hidden="true"></i>
                    <span className="qn-pool-chip-texto">{subtema.nombre}</span>
                  </button>
                );
              })}
              {tema.subtemas.length > 1 && (
                <button
                  type="button"
                  className="qn-pool-link"
                  disabled={disabled}
                  onClick={() => {
                    const ids = tema.subtemas.map((subtema) => subtema.id);
                    onChange(todosDelTema
                      ? seleccionados.filter((id) => !ids.includes(id))
                      : [...seleccionados, ...ids.filter((id) => !elegidosSet.has(id))]);
                  }}
                >
                  {todosDelTema ? 'Quitar los del tema' : 'Elegir todos los del tema'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
