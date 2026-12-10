import { useRef, useState, type ReactNode, type DragEvent } from 'react';
import type { EstadoConcepto, NodoCurricular } from '../../types/CurriculoCanvasTypes.ts';
import Toast, { type ToastData } from '../common/Toast.tsx';
import CurriculoCanvasConnectors from './CurriculoCanvasConnectors.tsx';
import CurriculoCanvasHeader from './CurriculoCanvasHeader.tsx';
import CurriculoCanvasLegend from './CurriculoCanvasLegend.tsx';
import CurriculoCanvasNodeLayer from './CurriculoCanvasNodeLayer.tsx';
import CurriculoDraftNode from './CurriculoDraftNode.tsx';
import CurriculoNodeTypeSelector from './CurriculoNodeTypeSelector.tsx';
import CurriculoZoomControls from './CurriculoZoomControls.tsx';
import CurriculoBackConfirm from './CurriculoBackConfirm.tsx';
import CurriculoDiscardConfirm from './CurriculoDiscardConfirm.tsx';
import CurriculoDeleteConfirm from './CurriculoDeleteConfirm.tsx';
import {
  attachCurriculoDraftNode,
  findCurriculoNode,
  invalidCurriculoAssociationMessage,
  isValidCurriculoDraftDrop,
  isValidCurriculoDrop,
  moveCurriculoNode,
  removeCurriculoNode,
  renameCurriculoNode,
} from './CurriculoCanvasOperations.ts';
import { useCurriculoCanvasPan } from './useCurriculoCanvasPan.ts';
import { useCurriculoDraftNode } from './useCurriculoDraftNode.ts';
import { useCurriculoCanvasState } from './useCurriculoCanvasState.ts';
import TaskGeneratingOverlay from '../common/TaskGeneratingOverlay.tsx';
import { numerarArbol } from '../../utils/curriculoNumeracion.ts';
import '../../styles/CurriculoCanvas.css';

type CanvasState = ReturnType<typeof useCurriculoCanvasState>;

interface DetailContext {
  tree: NodoCurricular;
  selected: NodoCurricular | null;
  onDelete: (id: string) => void;
  onSelectNode: (id: string) => void;
  /** Renombra un nodo (edición desde el panel de detalle). */
  onRename: (id: string, nombre: string) => void;
}

type PanelLateral = 'fuentes' | 'detalle';

interface Props {
  canvas: CanvasState;
  title: string;
  subtitle?: string;
  dirty: boolean;
  editable: boolean;
  addDisabled?: boolean;
  variant?: 'materia' | 'grupo';
  leftPanel: ReactNode;
  /** Nombre del panel izquierdo para su botón en pantallas angostas. */
  leftPanelLabel?: string;
  renderDetail?: (context: DetailContext) => ReactNode;
  estadoConcepto: (node: NodoCurricular) => EstadoConcepto;
  toast: ToastData | null;
  onToastChange: (toast: ToastData | null) => void;
  onDirty: () => void;
  onClose: () => void;
  onSave: () => boolean | Promise<boolean>;
  onDiscard: () => void;
  onEditMetadata?: () => void;
  saving?: boolean;
  /** Solo consulta: sin Guardar ni Descartar. */
  readOnly?: boolean;
  /**
   * Hay una tarea en curso (generación, vectorización): todo el editor queda
   * inactivo y solo responde el overlay que se pase como `children`.
   */
  busy?: boolean;
  children?: ReactNode;
}

function countDescendants(node: NodoCurricular | null): number {
  if (!node) return 0;
  return (node.hijos ?? []).reduce(
    (count, child) => count + 1 + countDescendants(child),
    0,
  );
}

export default function CurriculoCanvasEditor({
  canvas,
  title,
  subtitle,
  dirty,
  editable,
  addDisabled = false,
  variant = 'grupo',
  leftPanel,
  leftPanelLabel = 'Fuentes',
  renderDetail,
  estadoConcepto,
  toast,
  onToastChange,
  onDirty,
  onClose,
  onSave,
  onDiscard,
  onEditMetadata,
  saving = false,
  readOnly = false,
  busy = false,
  children,
}: Props) {
  const bloqueado = busy || saving;
  const {
    tree,
    setTree,
    selectedId,
    setSelectedId,
    editingId,
    setEditingId,
    expandedIds,
    setExpandedIds,
    zoom,
    changeZoom,
    canvasRef,
    canvasLayout,
    centerNode,
    toggleExpanded,
  } = canvas;
  const draft = useCurriculoDraftNode();
  const canvasPan = useCurriculoCanvasPan();
  const treeRef = useRef<HTMLElement>(null);
  const [showBackConfirm, setShowBackConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [deleteNodeId, setDeleteNodeId] = useState<string | null>(null);
  /**
   * Panel lateral abierto como cajón en pantallas angostas (≤ 1024px). En pantallas
   * anchas los dos paneles están siempre a la vista y este estado no se usa (CSS).
   */
  const [panelAbierto, setPanelAbierto] = useState<PanelLateral | null>(null);
  const alternarPanel = (panel: PanelLateral) =>
    setPanelAbierto((actual) => (actual === panel ? null : panel));
  /** Al elegir un nodo se abre su detalle. */
  const seleccionarNodo = (id: string) => {
    setSelectedId(id);
    setEditingId(null);
    if (renderDetail) setPanelAbierto('detalle');
  };
  const selected = selectedId ? findCurriculoNode(tree, selectedId) : null;
  const deleteNode = deleteNodeId
    ? findCurriculoNode(tree, deleteNodeId)
    : null;

  const updateName = (nodeId: string, name: string) => {
    if (!name.trim()) return;
    setTree((current) => renameCurriculoNode(
      current,
      nodeId,
      name.trim(),
    ));
    setEditingId(null);
    onDirty();
  };

  const handleDrop = (event: DragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault();
    const draggedId = event.dataTransfer.getData('text/plain');
    if (!draggedId || draggedId === targetId || !editable) return;

    const draggedDraft = draft.draftNode;
    if (draggedDraft && draggedId === draggedDraft.id) {
      const target = findCurriculoNode(tree, targetId);
      if (!target || !isValidCurriculoDraftDrop(draggedDraft, target)) {
        if (target) {
          onToastChange({
            tipo: 'advertencia',
            mensaje: invalidCurriculoAssociationMessage(draggedDraft, target),
          });
        }
        return;
      }
      setTree((current) =>
        attachCurriculoDraftNode(current, draggedDraft, targetId));
      setExpandedIds((current) => {
        const next = new Set(current);
        next.add(targetId);
        next.add(draggedDraft.id);
        return next;
      });
      draft.discard();
      setSelectedId(draggedDraft.id);
      onDirty();
      return;
    }

    const dragged = findCurriculoNode(tree, draggedId);
    const target = findCurriculoNode(tree, targetId);
    if (!dragged || !target) return;
    if (!isValidCurriculoDrop(dragged, target)) {
      onToastChange({
        tipo: 'advertencia',
        mensaje: invalidCurriculoAssociationMessage(dragged, target),
      });
      return;
    }
    setTree((current) => moveCurriculoNode(current, draggedId, targetId));
    setExpandedIds((current) => {
      const next = new Set(current);
      next.add(targetId);
      return next;
    });
    onDirty();
  };

  const requestBack = () => {
    if (bloqueado) return;
    if (!dirty) onClose();
    else setShowBackConfirm(true);
  };

  const discardAndExit = () => {
    if (saving) return;
    draft.discard();
    onDiscard();
    setShowBackConfirm(false);
    onClose();
  };

  const saveAndExit = async () => {
    if (saving) return;
    if (await save()) {
      setShowBackConfirm(false);
      onClose();
    }
  };

  const save = async () => {
    if (saving) return false;
    if (draft.draftNode) {
      onToastChange({
        tipo: 'advertencia',
        mensaje:
          'No se puede guardar mientras exista un nodo nuevo sin asociar. '
          + 'Arrastre el nodo a una posición válida o cancele su creación.',
      });
      return false;
    }
    return onSave();
  };

  return (
    <section
      className={`curriculo-modal curriculo-modal-${variant}`}
      role="dialog"
      aria-modal="true"
      aria-label="Editor de currículo"
    >
      <CurriculoCanvasHeader
        title={title}
        subtitle={subtitle}
        dirty={dirty}
        onBack={requestBack}
        onDiscard={() => setShowDiscardConfirm(true)}
        onSave={() => void save()}
        saving={bloqueado}
        inert={bloqueado}
        onEditMetadata={onEditMetadata}
        readOnly={readOnly}
      />

      <section
        className={`curriculo-layout${renderDetail ? '' : ' curriculo-layout-no-detail'}`}
        inert={bloqueado}
        aria-busy={bloqueado}
      >
        <div
          className={`curriculo-drawer curriculo-drawer-fuentes${panelAbierto === 'fuentes' ? ' is-open' : ''}`}
        >
          {leftPanel}
        </div>

        <section className="curriculo-canvas-stage">
          {/* Área del canvas: sus barras de desplazamiento quedan arriba de la leyenda. */}
          <div className="curriculo-canvas-area">
          <main
            className="curriculo-canvas"
            ref={canvasRef}
          onWheel={(event) => {
            event.preventDefault();
            changeZoom(zoom * (event.deltaY < 0 ? 1.1 : 0.9));
          }}
          onPointerDown={(event) =>
            canvasPan.onPointerDown(event, canvasRef.current)
          }
          onPointerMove={(event) =>
            canvasPan.onPointerMove(event, canvasRef.current)
          }
          onPointerUp={(event) =>
            canvasPan.onPointerEnd(event, canvasRef.current)
          }
          onPointerCancel={() =>
            canvasPan.onPointerCancel(canvasRef.current)
          }
          onDragOver={(event) =>
            canvasPan.onDragOver(event, canvasRef.current)
          }
          onClick={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest('.curriculo-name-input')) return;
            if (!target.closest(
              '.curriculo-node, .curriculo-draft-node, .curriculo-canvas-toolbar, .curriculo-legend, .curriculo-detail',
            )) {
              if (editingId) {
                const activeEditInput =
                  canvasRef.current?.querySelector<HTMLInputElement>(
                    '.curriculo-name-input',
                  );
                activeEditInput?.blur();
              }
              window.requestAnimationFrame(() => {
                setSelectedId(null);
                setEditingId(null);
                setPanelAbierto(null);
              });
            }
          }}
          >
            {draft.draftNode && (
              <CurriculoDraftNode
              key={draft.draftNode.id}
              node={draft.draftNode}
              onChangeName={draft.changeName}
              onEmpty={draft.discard}
              onCancel={draft.discard}
              onDragStart={(event) =>
                event.dataTransfer.setData('text/plain', draft.draftNode!.id)
              }
              />
            )}
            <div
              className="curriculo-tree-viewport"
              style={{
                width: canvasLayout.width * zoom,
                height: canvasLayout.height * zoom,
              }}
            >
              <section
                className="curriculo-tree"
                ref={treeRef}
                style={{
                  width: canvasLayout.width,
                  height: canvasLayout.height,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
              >
                <CurriculoCanvasConnectors
                  connectors={canvasLayout.connectors}
                  width={canvasLayout.width}
                  height={canvasLayout.height}
                />
                <CurriculoCanvasNodeLayer
                  positions={canvasLayout.nodes}
                  selectedId={selectedId}
                  editingId={editingId}
                  expandedIds={expandedIds}
                  editable={editable}
                  estadoConcepto={(id) => {
                    const node = findCurriculoNode(tree, id);
                    return node ? estadoConcepto(node) : 'sin_contenido';
                  }}
                  onSelect={seleccionarNodo}
                  onEdit={setEditingId}
                  onFinishEdit={updateName}
                  onCancelEdit={() => setEditingId(null)}
                  onToggle={toggleExpanded}
                  onDragStart={(event, id) =>
                    event.dataTransfer.setData('text/plain', id)
                  }
                  onDrop={handleDrop}
                  onDelete={setDeleteNodeId}
                  setRef={() => undefined}
                  prefijos={numerarArbol(tree)}
                />
              </section>
            </div>
          </main>
          {!readOnly && (
            <CurriculoNodeTypeSelector
              open={draft.showTypeSelector}
              disabled={!editable || addDisabled || draft.draftNode !== null}
              onToggle={draft.toggleTypeSelector}
              onSelect={draft.selectType}
            />
          )}
          <section
            className={`curriculo-panel-toggles${panelAbierto === 'fuentes' ? ' is-desplazado' : ''}`}
            aria-label="Paneles"
          >
            <button
              type="button"
              className={`btn ${panelAbierto === 'fuentes' ? 'btn-primary' : 'btn-light'}`}
              onClick={() => alternarPanel('fuentes')}
              aria-label={leftPanelLabel}
              title={leftPanelLabel}
              aria-pressed={panelAbierto === 'fuentes'}
            >
              <i className="bi bi-book" aria-hidden="true" />
            </button>
            {renderDetail && (
              <button
                type="button"
                className={`btn ${panelAbierto === 'detalle' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => alternarPanel('detalle')}
                aria-label="Estructura"
                title="Estructura"
                aria-pressed={panelAbierto === 'detalle'}
              >
                <i className="bi bi-tree" aria-hidden="true" />
              </button>
            )}
          </section>
          <CurriculoZoomControls
            zoom={zoom}
            onChange={changeZoom}
            stopPropagation
          />
          </div>
          <CurriculoCanvasLegend variant={variant === 'materia' ? 'materia' : undefined} />
        </section>

        {renderDetail && (
          <div
            className={`curriculo-drawer curriculo-drawer-detalle${panelAbierto === 'detalle' ? ' is-open' : ''}`}
          >
            {renderDetail({
              tree,
              selected,
              onDelete: setDeleteNodeId,
              onRename: updateName,
              onSelectNode: (id: string) => {
                setSelectedId(id);
                setEditingId(null);
                centerNode(id);
              },
            })}
          </div>
        )}
      </section>

      {children}
      <TaskGeneratingOverlay
        visible={saving}
        title="Guardando cambios"
        subtitle="Esperando respuesta del servidor"
      />
      <CurriculoBackConfirm
        open={showBackConfirm}
        onSaveAndExit={() => void saveAndExit()}
        onDiscardAndExit={discardAndExit}
        onContinue={() => setShowBackConfirm(false)}
      />
      <CurriculoDiscardConfirm
        open={showDiscardConfirm}
        onConfirm={() => {
          draft.discard();
          onDiscard();
          setShowDiscardConfirm(false);
        }}
        onCancel={() => setShowDiscardConfirm(false)}
      />
      <CurriculoDeleteConfirm
        open={deleteNode !== null}
        name={deleteNode?.nombre ?? ''}
        descendants={countDescendants(deleteNode)}
        onConfirm={() => {
          if (!deleteNodeId) return;
          setTree((current) => removeCurriculoNode(current, deleteNodeId));
          setSelectedId((current) =>
            current === deleteNodeId ? null : current);
          setEditingId(null);
          onDirty();
          setDeleteNodeId(null);
        }}
        onCancel={() => setDeleteNodeId(null)}
      />
      <Toast toast={toast} onCerrar={() => onToastChange(null)} />
    </section>
  );
}
