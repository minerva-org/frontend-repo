import { useMemo, useState } from 'react';
import type { NodoCurricular } from '../../types/CurriculoCanvasTypes.ts';
import { nodeIcon } from './NodoCurricular.tsx';
import {
  findCurriculoNode,
  findCurriculoParent,
  coberturaContenidoCurriculo,
  descripcionCobertura,
  hasUnsavedCurriculoChanges,
  isUnsavedCurriculoContent,
} from './CurriculoCanvasOperations.ts';

const unsavedClass = (node: NodoCurricular) =>
  hasUnsavedCurriculoChanges(node) ? 'is-unsaved' : undefined;

interface ChildLinkProps {
  node: NodoCurricular;
  onClick: () => void;
  showArrow?: boolean;
  mostrarCobertura?: boolean;
}

/** Punto a la izquierda: qué tanto de lo que hay debajo del nodo tiene contenido. */
function IndicadorCobertura({ node }: { node: NodoCurricular }) {
  const cobertura = coberturaContenidoCurriculo(node);
  const descripcion = descripcionCobertura(node, cobertura);
  return (
    <span
      className={`curriculo-child-cobertura cobertura-${cobertura.nivel}`}
      title={descripcion}
      role="img"
      aria-label={descripcion}
      data-testid="cobertura-contenido"
    />
  );
}

function ChildLink({
  node,
  onClick,
  showArrow = false,
  mostrarCobertura = true,
}: ChildLinkProps) {
  const cobertura = mostrarCobertura && node.tipo !== 'concepto'
    ? coberturaContenidoCurriculo(node)
    : null;
  return (
    <button
      type="button"
      className={['curriculo-child-link', unsavedClass(node)]
        .filter(Boolean)
        .join(' ')}
      onClick={onClick}
    >
      {mostrarCobertura && <IndicadorCobertura node={node} />}
      <i className={`bi ${nodeIcon(node.tipo)} me-2`} />
      <span className="curriculo-child-name">{node.nombre}</span>
      {cobertura && cobertura.total > 0 && (
        <small className="curriculo-child-conteo" aria-hidden="true">
          {cobertura.conContenido}/{cobertura.total}
        </small>
      )}
      {showArrow && (
        <i className="bi bi-chevron-right curriculo-child-arrow" />
      )}
    </button>
  );
}

interface Props {
  root: NodoCurricular;
  selected: NodoCurricular | null;
  puedeEditar: boolean;
  puedeAgregarContenido?: boolean;
  editingContentId: string | null;
  editingContentText: string;
  estadoConcepto: (node: NodoCurricular) => string;
  onEditingId: (id: string | null) => void;
  onEditingContentId: (id: string | null) => void;
  onEditingContentText: (text: string) => void;
  onApplyContent: (conceptoId: string, contenidoId: string, text: string) => void;
  onAddContent: (conceptoId: string) => void;
  onDelete: (id: string) => void;
  onSelectNode: (id: string) => void;
  /**
   * Indicador de contenido en la lista de hijos. Se oculta donde el contenido
   * no aplica (estructura de la materia: el contenido se agrega por grupo).
   */
  mostrarCobertura?: boolean;
}

export default function CurriculoDetallePanel({
  root,
  selected,
  puedeEditar,
  puedeAgregarContenido = puedeEditar,
  editingContentId,
  editingContentText,
  estadoConcepto,
  onEditingId,
  onEditingContentId,
  onEditingContentText,
  onApplyContent,
  onAddContent,
  onDelete,
  onSelectNode,
  mostrarCobertura = true,
}: Props) {
  const [tab, setTab] = useState<'arbol' | 'buscar'>('arbol');
  const [drillPath, setDrillPath] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');

  const normalizar = (value: string) =>
    value.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const resultados = useMemo(() => {
    const query = normalizar(busqueda.trim());
    if (!query) return null;
    const unidades: NodoCurricular[] = [];
    const temas: NodoCurricular[] = [];
    const conceptos: NodoCurricular[] = [];
    const collect = (node: NodoCurricular) => {
      if (normalizar(node.nombre).includes(query)) {
        if (node.tipo === 'unidad') unidades.push(node);
        if (node.tipo === 'tema') temas.push(node);
        if (node.tipo === 'concepto') conceptos.push(node);
      }
      node.hijos.forEach(collect);
    };
    collect(root);
    return { unidades, temas, conceptos };
  }, [busqueda, root]);

  let drillCurrent = root;
  for (const id of drillPath) {
    const next = findCurriculoNode(root, id);
    if (next) drillCurrent = next;
  }

  const seleccionarDrill = (node: NodoCurricular) => {
    setDrillPath((current) => [...current, node.id]);
    onSelectNode(node.id);
  };

  const volverDrill = (index: number) => {
    const next = drillPath.slice(0, index);
    setDrillPath(next);
    const target = index === 0
      ? root
      : findCurriculoNode(root, next[next.length - 1]);
    if (target) onSelectNode(target.id);
  };

  return (
    <aside className="curriculo-detail">
      <h2>Estructura de la materia</h2>
      <div className="curriculo-detail-tabs" role="tablist">
        <button
          type="button"
          className={tab === 'arbol' ? 'active' : ''}
          onClick={() => setTab('arbol')}
        >
          Árbol
        </button>
        <button
          type="button"
          className={tab === 'buscar' ? 'active' : ''}
          onClick={() => setTab('buscar')}
        >
          Buscar
        </button>
      </div>
      {tab === 'buscar' ? (
        <section className="curriculo-detail-search">
          <input
            type="search"
            className="form-control"
            value={busqueda}
            placeholder="Buscar unidades, temas o subtemas"
            onChange={(event) => setBusqueda(event.target.value)}
            autoComplete="off"
          />
          {!busqueda.trim() ? (
            <p className="text-secondary mt-3">
              Escribe para buscar en el currículo.
            </p>
          ) : resultados ? (
            <div className="curriculo-search-results">
              {([
                ['unidad', 'Unidades', resultados.unidades],
                ['tema', 'Temas', resultados.temas],
                ['concepto', 'Subtemas', resultados.conceptos],
              ] as const).map(([tipo, titulo, items]) => (
                <section key={tipo}>
                  <h4>{titulo}</h4>
                  {items.length === 0 ? (
                    <p className="text-secondary">Sin coincidencias.</p>
                  ) : items.map((item) => (
                    <ChildLink
                      key={item.id}
                      node={item}
                      mostrarCobertura={mostrarCobertura}
                      onClick={() => {
                        setTab('arbol');
                        onSelectNode(item.id);
                      }}
                    />
                  ))}
                </section>
              ))}
            </div>
          ) : null}
        </section>
      ) : !selected ? (
        <section className="curriculo-detail-drill">
          <nav className="curriculo-detail-breadcrumb" aria-label="Navegación curricular">
            <button
              type="button"
              className={unsavedClass(root)}
              onClick={() => volverDrill(0)}
            >
              {root.nombre || 'Materia'}
            </button>
            {drillPath.map((id, index) => {
              const node = findCurriculoNode(root, id);
              return node ? (
                <span key={id}>
                  <i className="bi bi-chevron-right" />
                  <button
                    type="button"
                    className={unsavedClass(node)}
                    onClick={() => volverDrill(index + 1)}
                  >
                    {node.nombre}
                  </button>
                </span>
              ) : null;
            })}
          </nav>
          <h3>{drillCurrent.nombre}</h3>
          {drillCurrent.hijos.length === 0 ? (
            <p className="text-secondary">Sin hijos.</p>
          ) : drillCurrent.hijos.map((child) => (
            <ChildLink
              key={child.id}
              node={child}
              mostrarCobertura={mostrarCobertura}
              showArrow
              onClick={() => seleccionarDrill(child)}
            />
          ))}
        </section>
      ) : (
        <article
          className={['curriculo-detail-card', unsavedClass(selected)]
            .filter(Boolean)
            .join(' ')}
        >
          {unsavedClass(selected) && (
            <span className="curriculo-unsaved-badge">
              <i className="bi bi-exclamation-circle me-1" />
              Cambios sin guardar
            </span>
          )}
          {selected.tipo !== 'materia' && (
            <div className="curriculo-detail-card-header">
              <button
                type="button"
                className="curriculo-detail-back"
                onClick={() => {
                  const parent = findCurriculoParent(root, selected.id);
                  if (parent) onSelectNode(parent.id);
                }}
              >
                <i className="bi bi-chevron-bar-left me-1" />
                Atrás
              </button>
              <span className="curriculo-detail-type">{selected.tipo}</span>
            </div>
          )}
          {selected.tipo === 'materia' && (
            <span className="curriculo-detail-type">{selected.tipo}</span>
          )}
          <h3>{selected.nombre}</h3>
          {puedeEditar && selected.tipo !== 'materia' && (
            <div className="curriculo-detail-actions">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onEditingId(selected.id);
                }}
              >
                <i className="bi bi-pencil me-1" />
                Editar
              </button>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={() => onDelete(selected.id)}
              >
                <i className="bi bi-trash me-1" />
                Eliminar
              </button>
            </div>
          )}
          {selected.tipo === 'concepto' ? (
            <>
              <span
                className={`badge curriculo-state-badge state-${estadoConcepto(selected)}`}
              >
                {estadoConcepto(selected).replaceAll('_', ' ')}
              </span>
              <h4>Contenido</h4>
              {selected.contenido.length === 0 ? (
                <p className="text-secondary">Sin contenido relacionado.</p>
              ) : (
                selected.contenido.map((item) => (
                  <article className="curriculo-content-editor" key={item.id}>
                    {editingContentId === item.id ? (
                      <>
                        <textarea
                          className="form-control"
                          rows={3}
                          value={editingContentText}
                          onChange={(event) =>
                            onEditingContentText(event.target.value)
                          }
                          autoFocus
                        />
                        <article className="d-flex justify-content-end gap-2">
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => onEditingContentId(null)}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              onApplyContent(
                                selected.id,
                                item.id,
                                editingContentText,
                              )
                            }
                          >
                            Aplicar
                          </button>
                        </article>
                      </>
                    ) : (
                      <article
                        className={`curriculo-content${
                          item.origen === 'ia' ? ' is-ia' : ''
                        }${isUnsavedCurriculoContent(item) ? ' is-unsaved' : ''}`}
                        onDoubleClick={() => {
                          if (!puedeAgregarContenido) return;
                          onEditingContentId(item.id);
                          onEditingContentText(item.descripcion);
                        }}
                      >
                        {item.descripcion}
                        {puedeAgregarContenido && (
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 mt-2 d-block"
                            onClick={() => {
                              onEditingContentId(item.id);
                              onEditingContentText(item.descripcion);
                            }}
                          >
                            Editar contenido
                          </button>
                        )}
                      </article>
                    )}
                  </article>
                ))
              )}
              {puedeAgregarContenido && (
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => onAddContent(selected.id)}
                >
                  <i className="bi bi-plus-lg me-1" />
                  Agregar contenido
                </button>
              )}
              <h4>Quizzes</h4>
              <p className="text-secondary">
                Sin datos reales en el prototipo.
              </p>
              <h4>Rendimiento</h4>
              <strong>—</strong>
              <small className="d-block text-secondary">
                Promedio disponible al integrar el backend.
              </small>
            </>
          ) : (
            <>
              <h4>
                {selected.tipo === 'materia'
                  ? 'Unidades'
                  : selected.tipo === 'unidad'
                    ? 'Temas'
                    : 'Conceptos'}
              </h4>
              {selected.hijos.length === 0 ? (
                <p className="text-secondary">Sin hijos.</p>
              ) : (
                selected.hijos.map((child) => (
                  <ChildLink
                    key={child.id}
                    node={child}
                    mostrarCobertura={mostrarCobertura}
                    onClick={() => onSelectNode(child.id)}
                  />
                ))
              )}
            </>
          )}
        </article>
      )}
    </aside>
  );
}
