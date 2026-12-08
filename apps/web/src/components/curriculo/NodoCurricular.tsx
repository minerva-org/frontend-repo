import { useEffect, useRef, type CSSProperties, type DragEvent } from 'react';
import type {
  EstadoConcepto,
  NodoCurricular as NodoCurricularData,
  TipoNodoCurricular,
} from '../../types/CurriculoCanvasTypes.ts';
import { hasUnsavedCurriculoChanges } from './CurriculoCanvasOperations.ts';

interface Props {
  nodo: NodoCurricularData;
  seleccionado: boolean;
  editable: boolean;
  editing: boolean;
  expanded: boolean;
  estado: EstadoConcepto | null;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onFinishEdit: (id: string, nombre: string) => void;
  onCancelEdit: () => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onDragStart: (event: DragEvent<HTMLElement>, id: string) => void;
  onDrop: (event: DragEvent<HTMLElement>, id: string) => void;
  setRef: (id: string, element: HTMLElement | null) => void;
  depth: number;
  /** Número visible ("Unidad 2", "2.1"); solo unidades y temas. */
  prefijo?: string;
  position: {
    x: number;
    y: number;
    width: number;
  };
}

export function nodeIcon(tipo: TipoNodoCurricular): string {
  if (tipo === 'materia') return 'bi-book';
  if (tipo === 'unidad') return 'bi-layers';
  if (tipo === 'tema') return 'bi-diagram-3';
  return 'bi-lightbulb';
}

export default function NodoCurricular({
  nodo,
  seleccionado,
  editable,
  editing,
  expanded,
  estado,
  onSelect,
  onEdit,
  onFinishEdit,
  onCancelEdit,
  onToggle,
  onDelete,
  onDragStart,
  onDrop,
  setRef,
  depth,
  prefijo,
  position,
}: Props) {
  const hasChildren = nodo.hijos.length > 0;
  const committedRef = useRef(false);
  useEffect(() => {
    if (editing) committedRef.current = false;
  }, [editing, nodo.id]);

  const commitName = (value: string) => {
    if (committedRef.current) return;
    committedRef.current = true;
    const nextName = value.trim();
    if (nextName && nextName !== nodo.nombre) {
      onFinishEdit(nodo.id, nextName);
    } else {
      onCancelEdit();
    }
  };

  const noGuardado = hasUnsavedCurriculoChanges(nodo);

  return (
    <article
      ref={(element) => setRef(nodo.id, element)}
      className={[
        'curriculo-node',
        `curriculo-node-${nodo.tipo}`,
        seleccionado ? 'is-selected' : '',
        editing ? 'is-editing' : '',
        nodo.origen === 'ia' ? 'is-ia' : '',
        noGuardado ? 'is-unsaved' : '',
        estado ? `state-${estado}` : '',
      ].filter(Boolean).join(' ')}
      style={{
        '--node-depth': depth,
        position: 'absolute',
        left: position.x,
        top: position.y,
        width: position.width,
      } as CSSProperties}
      onPointerDown={(event) => {
        if (editing) {
          event.stopPropagation();
          return;
        }
        onSelect(nodo.id);
      }}
      draggable={editable && !editing && nodo.tipo !== 'materia'}
      onDragStart={(event) => {
        if (editing) {
          event.preventDefault();
          return;
        }
        onDragStart(event, nodo.id);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (editable && nodo.tipo !== 'materia') onEdit(nodo.id);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => onDrop(event, nodo.id)}
    >
      {nodo.tipo !== 'materia' && editable && !editing && (
        <button
          type="button"
          className="curriculo-node-delete"
          aria-label={`Eliminar ${nodo.nombre}`}
          title={`Eliminar ${nodo.nombre}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(nodo.id);
          }}
        >
          <i className="bi bi-x-lg" />
        </button>
      )}
      {editing ? (
        <input
          className="curriculo-name-input"
          defaultValue={nodo.nombre}
          autoFocus
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          onBlur={(event) => commitName(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.stopPropagation();
              commitName(event.currentTarget.value);
            }
            if (event.key === 'Escape') {
              committedRef.current = true;
              onCancelEdit();
            }
          }}
        />
      ) : (
        <>
          <i className={`bi ${nodeIcon(nodo.tipo)} curriculo-node-icon`} />
          <span
            className="curriculo-node-name"
            title={editable ? 'Doble clic para editar el nombre' : undefined}
            onDoubleClick={(event) => {
              event.stopPropagation();
              if (editable && nodo.tipo !== 'materia') onEdit(nodo.id);
            }}
          >
            {prefijo && (
              <span className="curriculo-node-prefijo">{prefijo}</span>
            )}
            {nodo.nombre}
          </span>
          {hasChildren && nodo.tipo !== 'materia' && (
            <button
              type="button"
              className="curriculo-node-toggle"
              aria-label={expanded ? `Ocultar hijos de ${nodo.nombre}` : `Ver hijos de ${nodo.nombre}`}
              title={expanded ? 'Ocultar hijos' : 'Ver hijos'}
              onClick={(event) => {
                event.stopPropagation();
                onToggle(nodo.id);
              }}
            >
              <i className={`bi ${expanded ? 'bi-chevron-up' : 'bi-chevron-down'}`} />
            </button>
          )}
        </>
      )}
    </article>
  );
}
