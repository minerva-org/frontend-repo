import {
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Materia } from '../../types/types.ts';
import type { NodoCurricular } from '../../types/CurriculoCanvasTypes.ts';
import {
  startExtraerConceptosMateria,
  getMateriaExtractionTask,
  cancelMateriaExtractionTask,
  materiaExtraccionErrorMessage,
  materiaDocumentoErrorMessage,
  validarExtraccionMateria,
} from '../../services/materiaDocumentoService.ts';
import { cloneCurriculoTree } from '../curriculo/CurriculoCanvasOperations.ts';
import { useCurriculoCanvasState } from '../curriculo/useCurriculoCanvasState.ts';
import MateriaMetadataModal from './MateriaMetadataModal.tsx';
import MateriaPlanPanel from './MateriaPlanPanel.tsx';
import TaskGeneratingOverlay from '../common/TaskGeneratingOverlay.tsx';
import { type ToastData } from '../common/Toast.tsx';
import CurriculoCanvasEditor from '../curriculo/CurriculoCanvasEditor.tsx';
import CurriculoDetallePanel from '../curriculo/CurriculoDetallePanel.tsx';
import CurriculoReplaceConfirm from '../curriculo/CurriculoReplaceConfirm.tsx';
import { apiClient } from '../../services/ApiClient.ts';
import { validarMetadatosMateria } from '../../utils/materiaMetadatos.ts';
import { useTaskPolling } from '../../hooks/useTaskPolling.ts';
import type { MateriaExtractionTaskStatus } from '../../services/materiaDocumentoService.ts';
import '../../styles/ModalMateria.css';
import '../../styles/CurriculoCanvas.css';

export interface ConceptoForm {
  id: string;
  nombre: string;
}

export interface TemaForm {
  id: string;
  nombre: string;
  conceptos: ConceptoForm[];
}

export interface UnidadForm {
  id: string;
  nombre: string;
  temas: TemaForm[];
}

export interface DatosMateria {
  id: string;
  nombre: string;
  prefijo: string;
  planEstudioId: string;
  unidades: UnidadForm[];
  archivo: File | null;
  archivoExistenteId: string | null;
  archivoEliminado: boolean;
}

export type ModoModalMateria = 'nueva' | 'editar' | 'ver' | 'duplicar';

interface Props {
  materia?: Materia | null;
  /** Por defecto: 'editar' si llega una materia, si no 'nueva'. */
  modo?: ModoModalMateria;
  onCerrar: () => void;
  onGuardar: (datos: DatosMateria) => Promise<void>;
}

function derivarPrefijo(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 4)
    .toUpperCase();
}

function extraerNumeroDesdePrefijo(prefijo?: string): number {
  const match = prefijo?.match(/(\d)$/);
  const numero = match ? Number(match[1]) : 1;
  return Number.isFinite(numero) && numero >= 1 && numero <= 9 ? numero : 1;
}

/**
 * Arma el árbol del editor. Con `idsNuevos` (duplicar) cada unidad, tema y
 * concepto recibe un id nuevo para no chocar con los de la materia original.
 */
function buildTree(
  materia: Materia | null | undefined,
  opciones: { rootId?: string; nombre?: string; idsNuevos?: boolean } = {},
): NodoCurricular {
  const materiaId = opciones.rootId ?? materia?.id ?? `MAT-${crypto.randomUUID()}`;
  const nodoId = (actual?: string) =>
    opciones.idsNuevos || !actual ? crypto.randomUUID() : actual;
  return {
    id: materiaId,
    tipo: 'materia',
    nombre: opciones.nombre ?? materia?.nombre ?? '',
    origen: 'materia',
    revisionEstado: 'original',
    contenido: [],
    hijos: (materia?.unidades ?? []).map((unidad) => ({
      id: nodoId(unidad.id),
      tipo: 'unidad',
      nombre: unidad.nombre ?? '',
      origen: 'materia',
      revisionEstado: 'original',
      contenido: [],
      hijos: (unidad.temas ?? []).map((tema) => ({
        id: nodoId(tema.id),
        tipo: 'tema',
        nombre: tema.nombre ?? '',
        origen: 'materia',
        revisionEstado: 'original',
        contenido: [],
        hijos: (tema.conceptos ?? []).map((concepto) => ({
          id: nodoId(concepto.id),
          tipo: 'concepto',
          nombre: concepto.nombre ?? '',
          origen: 'materia',
          revisionEstado: 'original',
          estadoConcepto: 'sin_contenido',
          contenido: [],
          hijos: [],
        })),
      })),
    })),
  };
}

function treeToUnits(tree: NodoCurricular): UnidadForm[] {
  return (tree.hijos ?? [])
    .filter((unidad) => unidad.tipo === 'unidad')
    .filter((unidad) => unidad.nombre.trim())
    .map((unidad) => ({
      id: unidad.id,
      nombre: unidad.nombre.trim(),
      temas: (unidad.hijos ?? [])
        .filter((tema) => tema.tipo === 'tema')
        .filter((tema) => tema.nombre.trim())
        .map((tema) => ({
          id: tema.id,
          nombre: tema.nombre.trim(),
          conceptos: (tema.hijos ?? [])
            .filter((concepto) => concepto.tipo === 'concepto')
            .filter((concepto) => concepto.nombre.trim())
            .map((concepto) => ({
              id: concepto.id,
              nombre: concepto.nombre.trim(),
            })),
        }))
        .filter((tema) => tema.conceptos.length > 0),
    }))
    .filter((unidad) => unidad.temas.length > 0);
}

export default function ModalMateria({
  materia,
  modo: modoProp,
  onCerrar,
  onGuardar,
}: Props) {
  const modo: ModoModalMateria = modoProp ?? (materia ? 'editar' : 'nueva');
  const soloLectura = modo === 'ver';
  const duplicando = modo === 'duplicar';
  const esEdicion = modo === 'editar';
  // Al duplicar, la materia original solo aporta la estructura: es otra materia.
  const materiaActual = esEdicion || soloLectura ? materia : null;
  const [id] = useState(
    materiaActual?.id ?? crypto.randomUUID(),
  );
  const [nombreInicial] = useState(
    duplicando && materia ? `${materia.nombre} (copia)` : materia?.nombre ?? '',
  );
  const [prefijoInicial] = useState(
    materia?.prefijo?.replace(/\d$/, '') ?? '',
  );
  const [numeroInicial] = useState(() =>
    extraerNumeroDesdePrefijo(materia?.prefijo),
  );
  const [nombre, setNombre] = useState(nombreInicial);
  const [prefijo, setPrefijo] = useState(prefijoInicial);
  const [numero, setNumero] = useState(numeroInicial);
  const [prefijoModificado, setPrefijoModificado] = useState(duplicando);
  const [metadataConfirmada, setMetadataConfirmada] = useState(
    esEdicion || soloLectura,
  );
  const [editandoMetadatos, setEditandoMetadatos] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoExistenteId] = useState(
    materiaActual?.documentoMateriaId?.trim() || null,
  );
  const [archivoExistenteNombre] = useState(
    materiaActual?.documentoMateriaNombre?.trim() || '',
  );
  const [arbolInicial] = useState(() =>
    buildTree(materia, duplicando
      ? { rootId: id, nombre: nombreInicial, idsNuevos: true }
      : {}),
  );
  const [archivoEliminado, setArchivoEliminado] = useState(false);
  const canvasState = useCurriculoCanvasState(
    arbolInicial,
    24,
    { slotWidth: 500},
  );
  const {
    tree,
    setTree,
    setSelectedId,
    setExpandedIds,
    replaceTree,
  } = canvasState;
  const [baselineTree, setBaselineTree] = useState<NodoCurricular>(() =>
    cloneCurriculoTree(arbolInicial),
  );
  // Una copia todavía no existe: se puede guardar sin cambiarle nada.
  const [dirty, setDirty] = useState(duplicando);
  const [guardando, setGuardando] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [confirmarReemplazo, setConfirmarReemplazo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extraccionControllerRef = useRef<AbortController | null>(null);
  const [extraccionProgreso, setExtraccionProgreso] =
    useState<string | null>(null);
  const extractionPolling = useTaskPolling<MateriaExtractionTaskStatus>({
    enabled: true,
    fetchStatus: (tareaId) => getMateriaExtractionTask(tareaId),
    cancelStatus: (tareaId) => cancelMateriaExtractionTask(tareaId),
  });

  const stopExtraction = () => {
    extraccionControllerRef.current = null;
    setGenerando(false);
    setExtraccionProgreso(null);
  };

  const cancelExtraction = () => {
    extractionPolling.cancel();
    stopExtraction();
  };

  useEffect(() => {
    if (!extraccionControllerRef.current) return;
    if (extractionPolling.status?.progreso) {
      setExtraccionProgreso(extractionPolling.status.progreso);
    }
    if (extractionPolling.status?.estado === 'COMPLETADA') {
      const extracted = extractionPolling.status.resultado;
      const validationError = validarExtraccionMateria(extracted);
      if (validationError) {
        setToast({
          tipo: 'error',
          mensaje: validationError,
        });
      } else if (extracted) {
        const newTree: NodoCurricular = {
          id,
          tipo: 'materia',
          nombre: nombre.trim(),
          origen: 'materia',
          revisionEstado: 'original',
          contenido: [],
          hijos: extracted.units.map((unidad) => ({
            id: crypto.randomUUID(),
            tipo: 'unidad',
            nombre: unidad.name,
            origen: 'ia',
            revisionEstado: 'original',
            contenido: [],
            hijos: unidad.topics.map((tema) => ({
              id: crypto.randomUUID(),
              tipo: 'tema',
              nombre: tema.name,
              origen: 'ia',
              revisionEstado: 'original',
              contenido: [],
              hijos: tema.concepts.map((concepto) => ({
                id: crypto.randomUUID(),
                tipo: 'concepto',
                nombre: concepto.name,
                origen: 'ia',
                revisionEstado: 'original',
                estadoConcepto: 'sin_contenido',
                contenido: [],
                hijos: [],
              })),
            })),
          })),
        };
        replaceTree(newTree);
        setDirty(true);
      }
      stopExtraction();
    }
    if (extractionPolling.status?.estado === 'ERROR') {
      setToast({
        tipo: 'error',
        mensaje: extractionPolling.status.error
          ?? 'No se pudo extraer la jerarquía curricular.',
      });
      stopExtraction();
    }
  }, [
    extractionPolling.status,
    id,
    nombre,
    replaceTree,
    setDirty,
  ]);

  const prefijoFinal = `${prefijo}${numero}`;
  const datosInicialesValidos =
    nombre.trim().length > 0 && prefijo.trim().length > 0;

  const validarMetadatosExistentes = async (): Promise<string | null> => {
    try {
      const response = await apiClient.get<Materia[]>('/api/materias');
      return validarMetadatosMateria(
        response.data ?? [],
        materiaActual,
        nombre,
        prefijoFinal,
      );
    } catch {
      return 'No se pudo verificar si el nombre o el prefijo ya existen.';
    }
  };



  useEffect(() => {
    if (!metadataConfirmada || !datosInicialesValidos) return;
    setTree((current) => ({
      ...current,
      nombre: nombre.trim(),
      revisionEstado: current.nombre === nombre.trim()
        ? current.revisionEstado
        : 'modificado',
    }));
  }, [nombre, datosInicialesValidos]);

  useEffect(() => {
    if (!tree.hijos.length) {
      setExpandedIds(new Set([tree.id]));
      return;
    }
    setExpandedIds((current) => {
      if (current.size > 0) return current;
      const next = new Set<string>();
      const collect = (node: NodoCurricular) => {
        next.add(node.id);
        node.hijos.forEach(collect);
      };
      collect(tree);
      return next;
    });
  }, [tree]);


  const generarDesdePlan = async () => {
    if (!datosInicialesValidos) {
      setToast({
        tipo: 'advertencia',
        mensaje: 'Ingresa el nombre de la materia y el prefijo.',
      });
      return;
    }
    if (!archivo) {
      setToast({
        tipo: 'advertencia',
        mensaje: 'Selecciona el plan de estudio PDF.',
      });
      return;
    }
    if ((tree.hijos ?? []).length > 0) {
      setConfirmarReemplazo(true);
      return;
    }
    await iniciarExtraccion(archivo);
  };

  const iniciarExtraccion = async (archivo: File) => {
    setToast(null);
    setGenerando(true);
    setExtraccionProgreso('Preparando el documento');
    const controller = new AbortController();
    extraccionControllerRef.current = controller;
    extractionPolling.begin();
    try {
      const tareaId = await startExtraerConceptosMateria(
        archivo,
        controller.signal,
      );
      extractionPolling.start(tareaId);
    } catch (caught) {
      extractionPolling.reset();
      if (caught instanceof Error
          && (caught.name === 'AbortError' || caught.name === 'CanceledError')) {
        stopExtraction();
        return;
      }
      setToast({
        tipo: 'error',
        mensaje: materiaExtraccionErrorMessage(caught),
      });
      stopExtraction();
    }
  };

  const guardar = async () => {
    if (guardando) return false;
    if (!datosInicialesValidos) {
      setToast({
        tipo: 'advertencia',
        mensaje: 'Ingresa el nombre de la materia y el prefijo.',
      });
      return false;
    }
    const conflicto = await validarMetadatosExistentes();
    if (conflicto) {
      setToast({
        tipo: 'advertencia',
        mensaje: conflicto,
      });
      setMetadataConfirmada(false);
      setEditandoMetadatos(true);
      return false;
    }
    setGuardando(true);
    try {
      await onGuardar({
        id,
        nombre: nombre.trim(),
        prefijo: prefijoFinal,
        planEstudioId: '',
        archivo,
        archivoExistenteId,
        archivoEliminado,
        unidades: treeToUnits(tree),
      });
      setBaselineTree(cloneCurriculoTree(tree));
      setDirty(false);
      return true;
    } catch (caught) {
      setToast({
        tipo: 'error',
        mensaje: materiaDocumentoErrorMessage(
          caught,
          'No se pudo guardar la materia.',
        ),
      });
      return false;
    } finally {
      setGuardando(false);
    }
  };

  const descartar = () => {
    replaceTree(baselineTree);
    setNombre(nombreInicial);
    setPrefijo(prefijoInicial);
    setNumero(numeroInicial);
    setArchivo(null);
    setArchivoEliminado(false);
    setPrefijoModificado(duplicando);
    setDirty(duplicando);
  };

  const cerrar = () => {
    cancelExtraction();
    onCerrar();
  };

  const cerrarMetadatos = () => {
    if (editandoMetadatos) {
      setNombre(nombreInicial);
      setPrefijo(prefijoInicial);
      setNumero(numeroInicial);
      setMetadataConfirmada(true);
      setEditandoMetadatos(false);
      setEditandoMetadatos(false);
      return;
    }
    cerrar();
  };

  return (
    <article
      className={`mm-overlay${!metadataConfirmada ? ' materia-canvas-setup-open' : ''}`}
    >
      {!metadataConfirmada && (
        <MateriaMetadataModal
          open
          title={esEdicion
            ? 'Editar materia'
            : duplicando ? 'Duplicar materia' : 'Nueva materia'}
          nombre={nombre}
          prefijo={prefijo}
          numero={numero}
          error=""
          valid={datosInicialesValidos}
          onNombreChange={(value) => {
            setNombre(value);
            if (!prefijoModificado) setPrefijo(derivarPrefijo(value));
          }}
          onPrefijoChange={(value) => {
            setPrefijo(value);
            setPrefijoModificado(true);
          }}
          onNumeroChange={setNumero}
          onClose={cerrarMetadatos}
          onConfirm={async () => {
            if (!datosInicialesValidos) return;
            const conflicto = await validarMetadatosExistentes();
            if (conflicto) {
              setToast({
                tipo: 'advertencia',
                mensaje: conflicto,
              });
              return;
            }
            const metadataChanged =
              !esEdicion
              || nombre.trim() !== materia?.nombre?.trim()
              || prefijoFinal !== materia?.prefijo;
            setSelectedId(id);
            setExpandedIds(new Set([id]));
            setMetadataConfirmada(true);
            setEditandoMetadatos(false);
            setTree((current) => ({
              ...current,
              nombre: nombre.trim(),
              revisionEstado: metadataChanged
                ? 'modificado'
                : current.revisionEstado,
            }));
            if (metadataChanged) setDirty(true);
          }}
        />
      )}
      <CurriculoCanvasEditor
        canvas={canvasState}
        title={prefijoFinal}
        subtitle={nombre.trim()}
        dirty={dirty}
        editable={!soloLectura}
        readOnly={soloLectura}
        busy={generando}
        addDisabled={soloLectura || generando || guardando || !metadataConfirmada}
        variant="materia"
        onEditMetadata={soloLectura ? undefined : () => {
          setEditandoMetadatos(true);
          setMetadataConfirmada(false);
        }}
        leftPanelLabel="Plan de estudio"
        leftPanel={
          <MateriaPlanPanel
            archivo={archivo}
            archivoExistenteId={archivoExistenteId}
            archivoExistenteNombre={archivoExistenteNombre}
            archivoEliminado={archivoEliminado}
            generando={generando}
            fileInputRef={fileInputRef}
            onFileChange={(next) => {
              setArchivo(next);
              if (next) setArchivoEliminado(false);
              setDirty(true);
            }}
            onGenerate={() => void generarDesdePlan()}
            readOnly={soloLectura}
          />
        }
        renderDetail={({ tree, selected, onDelete, onSelectNode, onRename }) => (
          <CurriculoDetallePanel
            root={tree}
            selected={selected}
            puedeEditar={!soloLectura}
            puedeAgregarContenido={false}
            mostrarCobertura={false}
            editingContentId={null}
            editingContentText=""
            estadoConcepto={() => 'sin_contenido'}
            onRename={onRename}
            onSelectNode={onSelectNode}
            onEditingContentId={() => undefined}
            onEditingContentText={() => undefined}
            onApplyContent={() => undefined}
            onAddContent={() => undefined}
            onDelete={onDelete}
          />
        )}
        estadoConcepto={() => 'sin_contenido'}
        toast={toast}
        onToastChange={setToast}
        onDirty={() => setDirty(true)}
        onClose={cerrar}
        onSave={guardar}
        onDiscard={descartar}
        saving={guardando}
      >
        <TaskGeneratingOverlay
          visible={generando}
          title="Generando estructura curricular"
          subtitle={[
            extraccionProgreso,
            archivo?.name,
          ].filter(Boolean).join(' • ')}
          onCancel={cancelExtraction}
        />
        <CurriculoReplaceConfirm
          open={confirmarReemplazo}
          fileName={archivo?.name}
          onCancel={() => setConfirmarReemplazo(false)}
          onConfirm={() => {
            setConfirmarReemplazo(false);
            if (archivo) void iniciarExtraccion(archivo);
          }}
        />
      </CurriculoCanvasEditor>
    </article>
  );
}
