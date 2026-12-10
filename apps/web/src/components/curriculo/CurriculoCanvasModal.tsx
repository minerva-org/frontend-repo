import { useEffect, useRef, useState } from 'react';
import demoTree from '../../mocks/curriculoDemo.json';
import type {
  EstadoConcepto,
  NodoCurricular,
} from '../../types/CurriculoCanvasTypes.ts';
import CurriculoFuentePanel from './CurriculoFuentePanel.tsx';
import CurriculoDetallePanel from './CurriculoDetallePanel.tsx';
import { type ToastData } from '../common/Toast';
import TaskGeneratingOverlay from '../common/TaskGeneratingOverlay.tsx';
import { cloneCurriculoTree } from './CurriculoCanvasOperations.ts';
import {
  evaluateCurriculoGeneration,
  type CurriculoGenerationResult,
} from './CurriculoGenerationOutcome.ts';
import { useCurriculoSources } from './useCurriculoSources.ts';
import { useCurriculoContent } from './useCurriculoContent.ts';
import {
  getCurriculo,
  putCurriculo,
  curriculoBackendToNode,
} from '../../services/CurriculoService';
import {
  createCurriculumTask,
  type CurriculumGenerationRequest,
} from '../../services/CurriculoIaService';
import { useCurriculoTaskPolling } from './useCurriculoTaskPolling';
import { useCurriculoCanvasState } from './useCurriculoCanvasState.ts';
import CurriculoCanvasEditor from './CurriculoCanvasEditor.tsx';

interface Props {
  open: boolean;
  grupoId: string;
  grupoNombre: string;
  materiaNombre: string;
  docenteNombre: string;
  puedeEditar: boolean;
  onClose: () => void;
}


function estadoConcepto(node: NodoCurricular): EstadoConcepto {
  return node.estadoConcepto ?? (node.contenido.length ? 'con_contenido' : 'sin_contenido');
}

export default function CurriculoCanvasModal({
  open,
  grupoId,
  grupoNombre,
  materiaNombre,
  docenteNombre,
  puedeEditar,
  onClose,
}: Props) {
  const canvasState = useCurriculoCanvasState(
    demoTree as unknown as NodoCurricular,
  );
  const {
    tree,
    setTree,
    setEditingId,
    replaceTree,
  } = canvasState;
  const [dirty, setDirty] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const guardandoRef = useRef(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [baselineTree, setBaselineTree] = useState<NodoCurricular>(() =>
    cloneCurriculoTree(demoTree as unknown as NodoCurricular),
  );
  const sources = useCurriculoSources(grupoId);
  const taskPolling = useCurriculoTaskPolling(grupoId, true);
  const content = useCurriculoContent(setTree, () => setDirty(true));


  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getCurriculo(grupoId)
      .then((curriculo) => {
        if (cancelled) return;
        if (curriculo.unidades.length > 0) {
          const realTree = curriculoBackendToNode(
            curriculo,
            materiaNombre,
          );
          setBaselineTree(cloneCurriculoTree(realTree));
          replaceTree(realTree);
          setDirty(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setToast({
            tipo: 'advertencia',
            mensaje: 'No se pudo cargar el currículo real. Se muestra el prototipo local.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [grupoId, materiaNombre, open]);

  useEffect(() => {
    if (!taskPolling.status) return;
    if (taskPolling.status.estado === 'COMPLETADA') {
      const outcome = evaluateCurriculoGeneration(
        tree,
        taskPolling.status.resultado as CurriculoGenerationResult | null,
      );
      if (outcome.aplicar) {
        setTree(outcome.arbol);
        setDirty(true);
        sources.markNewSourcesProcessed();
        setToast({ tipo: outcome.tipo, mensaje: outcome.mensaje });
      } else {
        sources.stopGenerating();
        setToast({ tipo: 'error', mensaje: outcome.mensaje });
      }
      void taskPolling.cancel();
    }
    if (taskPolling.status.estado === 'ERROR') {
      sources.stopGenerating();
      console.error('[curriculo] Generación fallida', {
        tareaId: taskPolling.tareaId,
        estado: taskPolling.status.estado,
        error: taskPolling.status.error,
      });
      setToast({
        tipo: 'error',
        mensaje:
          taskPolling.status.error?.trim()
          || 'No se pudo generar el contenido de la fuente. Intenta nuevamente.',
      });
      void taskPolling.cancel();
    }
  }, [taskPolling.status]);

  if (!open) return null;

  const discardChanges = () => {
    replaceTree(baselineTree);
    setEditingId(null);
    setDirty(false);
  };

  const save = async (): Promise<boolean> => {
    // El estado tarda un render en actualizarse: dos clics seguidos mandaban
    // dos PUT con las mismas unidades nuevas y el grupo quedaba con duplicados.
    if (guardando || guardandoRef.current) return false;
    guardandoRef.current = true;
    setGuardando(true);
    try {
      const persisted = await putCurriculo(grupoId, tree);
      const persistedTree = curriculoBackendToNode(
        persisted,
        materiaNombre,
      );
      setBaselineTree(cloneCurriculoTree(persistedTree));
      replaceTree(persistedTree);
      setEditingId(null);
      setDirty(false);
      setToast({
        tipo: 'exito',
        mensaje: 'Currículo actualizado correctamente.',
      });
      return true;
    } catch {
      setToast({
        tipo: 'error',
        mensaje: 'No se pudo guardar el currículo. Los cambios locales siguen pendientes.',
      });
      return false;
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  const generateFromSources = async () => {
    if (sources.newFiles.length === 0) return;
    sources.generate();
    taskPolling.begin();
    try {
      const request: CurriculumGenerationRequest = {
        grupoId,
        materiaNombre,
        arbol: tree,
        fuentes: sources.newFiles.map((entry) => ({
          documentoId: entry.documentoId,
          checksumSha256: entry.checksumSha256,
          nombre: entry.nombre,
        })),
        fuentesProcesadas: [],
        modoFusion: 'conservadora',
      };

      const tareaId = await createCurriculumTask(grupoId, request);
      taskPolling.start(tareaId);
    } catch (caught) {
      taskPolling.reset();
      sources.stopGenerating();
      setToast({
        tipo: 'error',
        mensaje:
          caught instanceof Error
            ? caught.message
            : 'No se pudo iniciar la generación de contenido.',
      });
    }
  };

  const cancelGeneration = () => {
    taskPolling.cancel();
    sources.stopGenerating();
    setToast({
      tipo: 'advertencia',
      mensaje: 'Generación cancelada. La fuente sigue pendiente de procesar.',
    });
  };

  const generandoContenido = sources.generating
    || taskPolling.status?.estado === 'EN_COLA'
    || taskPolling.status?.estado === 'PROCESANDO';
  // Subir una fuente la vectoriza en el backend antes de responder.
  const vectorizando = sources.uploading;

  return (
    <CurriculoCanvasEditor
      canvas={canvasState}
      busy={generandoContenido || vectorizando}
      title={grupoNombre}
      subtitle={`${materiaNombre} · ${docenteNombre}`}
      dirty={dirty}
      editable={puedeEditar}
      addDisabled={
        sources.uploading
        || sources.generating
        || taskPolling.status?.estado === 'EN_COLA'
        || taskPolling.status?.estado === 'PROCESANDO'
      }
      leftPanel={
        <CurriculoFuentePanel
          sources={sources.sources}
          puedeEditar={puedeEditar}
          hasNewSource={sources.hasNewSource}
          uploading={sources.uploading}
          uploadError={sources.uploadError}
          generating={
            sources.generating
            || taskPolling.status?.estado === 'EN_COLA'
            || taskPolling.status?.estado === 'PROCESANDO'
          }
          fileInputRef={sources.fileInputRef}
          onAddSource={sources.addSource}
          onGenerate={generateFromSources}
          onOpenFilePicker={sources.openFilePicker}
          onRemoveSource={sources.removeSource}
        />
      }
      renderDetail={({ tree, selected, onDelete, onSelectNode, onRename }) => (
        <CurriculoDetallePanel
          root={tree}
          selected={selected}
          puedeEditar={puedeEditar}
          editingContentId={content.editingContentId}
          editingContentText={content.editingContentText}
          estadoConcepto={estadoConcepto}
          onRename={onRename}
          onSelectNode={onSelectNode}
          onEditingContentId={content.setEditingContentId}
          onEditingContentText={content.setEditingContentText}
          onApplyContent={content.updateContent}
          onAddContent={content.addContent}
          onDelete={onDelete}
        />
      )}
      estadoConcepto={estadoConcepto}
      toast={toast}
      onToastChange={setToast}
      onDirty={() => setDirty(true)}
      onClose={onClose}
      onSave={save}
      saving={guardando}
      onDiscard={discardChanges}
    >
      <TaskGeneratingOverlay
        visible={vectorizando && !generandoContenido}
        title="Vectorizando documento"
        subtitle={sources.sourceName
          ? `Por favor espera, estamos preparando «${sources.sourceName}» para usarlo como fuente.`
          : 'Por favor espera, estamos preparando el documento para usarlo como fuente.'}
      />
      <TaskGeneratingOverlay
        visible={generandoContenido}
        title="Generando contenido curricular"
        subtitle={taskPolling.status?.progreso
          || sources.sourceName
          || 'Fuente nueva'}
        onCancel={cancelGeneration}
      />
    </CurriculoCanvasEditor>
  );
}
