import { useCallback,useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSidebar } from '../context/SidebarContext.tsx';
import SidebarToggleIcon from '../components/common/SidebarToggleIcon.tsx';
import ModalMateria, { type DatosMateria } from '../components/modals/ModalMateria.tsx';
import type { Materia } from '../types/types.ts';
import { apiClient } from '../services/ApiClient.ts';
import { useAuth } from '../context/AuthContext.tsx';
import {
  descargarDocumentoMateria,
  deleteArchivoTemporal,
  uploadArchivoTemporal,
} from '../services/materiaDocumentoService.ts';
import Toast, {type ToastData}  from '../components/common/Toast.tsx'
import { acortarNombreArchivo, esTroncoComunSoloLectura, nombreVisibleMateria, puedeCambiarEstadoMateria } from '../utils/materiaPermisos.ts';

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

type EstadoModal =
  | { tipo: 'nueva' }
  | { tipo: 'editar' | 'ver' | 'duplicar'; materia: Materia }
  | null;

type MateriaListado = Materia;

export default function Materias() {
  const { toggleSidebar } = useSidebar();
  const [materias, setMaterias] = useState<MateriaListado[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [modal, setModal] = useState<EstadoModal>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastData | null>(null);
  const [documentoDescargando, setDocumentoDescargando] = useState<string | null>(null);
  const [progresoDescarga, setProgresoDescarga] = useState(0);
  const cerrarToast = useCallback(() => { setToast(null);}, []);
  const { role, selectedPlantel } = useAuth();


  function extractErrorMessage(err: unknown, fallback: string): string {
    if (typeof err === 'object' && err !== null) {
      const maybeResponse = 'response' in err ? (err as { response?: { data?: { mensaje?: string; message?: string } } }).response : undefined;
      const backendMessage = maybeResponse?.data?.mensaje ?? maybeResponse?.data?.message;
      if (backendMessage) return String(backendMessage);

      const maybeMessage = 'message' in err ? (err as { message?: string }).message : undefined;
      if (maybeMessage) return String(maybeMessage);
    }

    return fallback;
  }

  async function loadMaterias() {
    setCargando(true);
    setError('');

    try {
      const plantelId = role === 'directorPlantel' || role === 'coordinador' || role === 'directorGeneral'
        ? selectedPlantel?.id ?? null
        : null;
      const response = await apiClient.get<Materia[]>(
        plantelId != null
          ? `/api/materias?plantelId=${encodeURIComponent(plantelId)}`
          : '/api/materias',
      );

      setMaterias(response.data ?? []);
    } catch (err) {
      const message = extractErrorMessage(err, 'No se pudieron cargar las materias. Intenta recargar la página.');
      setMaterias([]);
      setError(message);
      setToast({ mensaje: message, tipo: 'error' });
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void loadMaterias();
  }, []);

  const filtradas = useMemo(() => {
    const q = normalizar(busqueda);
    if (!q) return materias;
    return materias.filter(
      (m) =>
        normalizar(m.id).includes(q) ||
        normalizar(m.nombre).includes(q) ||
        normalizar(m.prefijo).includes(q) ||
        normalizar(nombreVisibleMateria(m)).includes(q),
    );
  }, [materias, busqueda]);

  async function handleGuardar(datos: DatosMateria) {
    let documentoTemporalId: string | null = null;
    let materiaPersistida = false;

    try {
      let documentoMateriaId: string | null = null;
      if (datos.archivo) {
        const archivoSubido = await uploadArchivoTemporal(datos.archivo);
        documentoMateriaId = archivoSubido.fileId;
        documentoTemporalId = archivoSubido.fileId;
      }

      if (modal?.tipo === 'editar') {
        if (!datos.archivo) {
          documentoMateriaId = datos.archivoEliminado
            ? null
            : datos.archivoExistenteId;
        }
        const payload = {
          id: modal.materia.id,
          nombre: datos.nombre,
          prefijo: datos.prefijo,
          planEstudioId: null,
          documentoMateriaId,
          plantelId: role === 'directorPlantel' || role === 'coordinador'
            ? selectedPlantel?.id ?? null
            : modal.materia.plantelId ?? null,
          unidades: (datos.unidades ?? []).map((unidad) => ({
            id: unidad.id,
            nombre: unidad.nombre.trim(),
            temas: (unidad.temas ?? []).map((tema) => ({
              id: tema.id,
              nombre: tema.nombre.trim(),
              conceptos: (tema.conceptos ?? []).map((concepto) => ({
                id: concepto.id,
                nombre: concepto.nombre.trim(),
              })),
            })),
          })),
        };

        const plantelQuery = role === 'directorPlantel' || role === 'coordinador'
          ? `?plantelId=${encodeURIComponent(selectedPlantel?.id ?? '')}`
          : '';
        const response = await apiClient.patch<Materia>(
          `/api/materias/${modal.materia.id}${plantelQuery}`,
          payload,
        );
        materiaPersistida = true;
        setMaterias((prev) => prev.map((m) => (m.id === modal.materia.id ? response.data : m)));
        await loadMaterias();
        setModal(null);
        setToast({
          mensaje:'Materia actualizada correctamente.',
          tipo:'exito'});
        return;
      }

      const payload = {
        id: datos.id,
        nombre: datos.nombre,
        prefijo: datos.prefijo,
        planEstudioId: null,
        documentoMateriaId,
        plantelId: role === 'directorPlantel' || role === 'coordinador'
          ? selectedPlantel?.id ?? null
          : null,
        unidades: (datos.unidades ?? []).map((unidad) => ({
          id: unidad.id,
          nombre: unidad.nombre.trim(),
          temas: (unidad.temas ?? []).map((tema) => ({
            id: tema.id,
            nombre: tema.nombre.trim(),
            conceptos: (tema.conceptos ?? []).map((concepto) => ({
              id: concepto.id,
              nombre: concepto.nombre.trim(),
            })),
          })),
        })),
      };

      const materiaResponse = await apiClient.post<Materia>('/api/materias', payload);
      materiaPersistida = true;
      setMaterias((prev) => [materiaResponse.data, ...prev]);
      await loadMaterias();
      const fueDuplicada = modal?.tipo === 'duplicar';
      setModal(null);
      setToast({
        mensaje: fueDuplicada
          ? 'Materia duplicada correctamente. La copia ya es editable para tu plantel.'
          : 'Materia guardada correctamente.',
        tipo:'exito'});
    } catch (err) {
      if (documentoTemporalId && !materiaPersistida) {
        try {
          await deleteArchivoTemporal(documentoTemporalId);
        } catch {
          // La limpieza será segura en el backend si el archivo ya quedó asociado.
        }
      }
      const message = extractErrorMessage(err, 'No se pudo guardar la materia.');
      setError(message);
      throw err;
    }
  }

  const [confirmDeactivate, setConfirmDeactivate] = useState<Materia | null>(null);

  async function handleDeactivate(materia: Materia) {
    try {
       await apiClient.patch(
        `/api/materias/${materia.id}/estado`,
        null,
        {
          params: {
            estado: false,
          },
        },
      );

      setMaterias((prev) =>
        prev.map((item) =>
          item.id === materia.id
            ? { ...item, activo: false }
            : item,
        ),
      );

      setConfirmDeactivate(null);

      setToast({
        mensaje: 'Materia desactivada correctamente.',
        tipo: 'exito',
      });
    } catch (err) {
      const message = extractErrorMessage(
        err,
        'No se pudo desactivar la materia.',
      );

      setToast({
        mensaje: message,
        tipo: 'error',
      });
    }
  }

  async function handleActivate(materia: Materia) {
    try {
      await apiClient.patch(
        `/api/materias/${materia.id}/estado`,
        null,
        {
          params: {
            estado: true,
          },
        },
      );

      setMaterias((prev) =>
        prev.map((item) =>
          item.id === materia.id
            ? { ...item, activo: true }
            : item,
        ),
      );

      setToast({
        mensaje: 'Materia reactivada correctamente.',
        tipo: 'exito',
      });
    } catch (err) {
      const message = extractErrorMessage(
        err,
        'No se pudo reactivar la materia.',
      );

      setToast({
        mensaje: message,
        tipo: 'error',
      });
    }
  }

  function abrirConfirmacionEliminacion(materia: Materia) {
    setConfirmDeactivate(materia);
  }

  async function handleDescargarDocumento(materia: Materia) {
    if (!materia.documentoMateriaId) return;

    const documentoId = materia.documentoMateriaId;

    setDocumentoDescargando(documentoId);
    setProgresoDescarga(0);

    try {
      await descargarDocumentoMateria(
        documentoId,
        nombreVisibleMateria(materia),
        setProgresoDescarga,
      );
    } catch {
      setToast({
        mensaje: 'No se pudo descargar el plan de estudio.',
        tipo: 'error',
      });
    } finally {
      setDocumentoDescargando(null);
      setProgresoDescarga(0);
    }
  }


  return (
    <article className="min-vh-100" style={{ color: 'var(--seige-texto)' }}>
      {/* Barra superior */}
      <header
        className="sticky-top z-3 d-flex align-items-center gap-3 px-3 py-2 text-white"
        style={{ background: 'var(--ar-profundo)' }}
      >
        <button
          type="button"
          className="btn btn-link text-white p-1 text-decoration-none"
          onClick={toggleSidebar}
          title="Mostrar u ocultar menú"
          aria-label="Mostrar u ocultar menú"
        >
          <SidebarToggleIcon className="fs-4" />
        </button>

        <span className="fw-bold">Materias</span>
      </header>

      {/* Contenido */}
      <main
        className="container-fluid d-flex flex-column gap-3 mx-auto p-3 p-md-4"
        style={{ maxWidth: '72rem' }}
      >
        {/* Encabezado */}
        <section
          className="rounded-4 p-3 p-md-4 text-white"
          style={{
            background:
              'linear-gradient(135deg, var(--ar-profundo), color-mix(in srgb, var(--ar-profundo) 60%, var(--ar-azul)))',
          }}
        >
          <h1 className="h5 fw-bold mb-2">Catálogo de materias</h1>
          <p
            className="small mb-0"
            style={{ color: 'color-mix(in srgb, var(--ar-nieve) 80%, var(--ar-neblina))' }}
          >
            Registro y mantenimiento de materias, prefijos y planes de estudio.
          </p>
        </section>

        {/* Buscador y botón */}
        <section className="d-flex flex-column flex-md-row align-items-md-center gap-3">
          <article className="position-relative flex-grow-1">
            <i
              className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3"
              style={{ color: 'var(--ar-acero)' }}
            />

            <input
              type="search"
              className="form-control ps-5 py-2"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar materia por nombre o prefijo"
              aria-label="Buscar materias"
              style={{ borderColor: 'color-mix(in srgb, var(--ar-acero) 45%, white)' }}
            />
          </article>

          {(role === 'directorPlantel' || role === 'directorGeneral') && (
            <button
              type="button"
              className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2 text-nowrap fw-semibold px-3 py-2"
              onClick={() => setModal({ tipo: 'nueva' })}
            >
              <i className="bi bi-plus-lg" />
              Nueva materia
            </button>
          )}
        </section>

        {/* Listado */}
        <section
          className="bg-white border rounded-4 overflow-hidden"
          style={{ borderColor: 'var(--seige-borde)' }}
        >
          {error && (
            <article className="alert alert-danger rounded-0 mb-0" role="alert">
              {error}
            </article>
          )}

          {cargando ? (
            <article
              className="text-center py-5"
              style={{ color: 'var(--ar-acero)' }}
            >
              <span className="spinner-border spinner-border-sm me-2" />
              Cargando materias...
            </article>
          ) : filtradas.length === 0 ? (
            <p
              className="text-center py-5 px-3 mb-0"
              style={{ color: 'var(--ar-acero)' }}
            >
              {busqueda
                ? `No hay materias que coincidan con "${busqueda}".`
                : 'Aún no hay materias.'}
            </p>
          ) : (
            <>
              {/* Escritorio y tablet */}
              <article className="table-responsive d-none d-md-block">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="px-3 py-3 text-uppercase small fw-bold">
                        Nombre
                      </th>
                      <th className="px-3 py-3 text-uppercase small fw-bold">
                        Prefijo
                      </th>
                      <th className="px-3 py-3 text-uppercase small fw-bold">
                        Plan de estudio
                      </th>
                      <th className="px-3 py-3 text-uppercase small fw-bold text-end">
                        Acciones
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtradas.map((m) => {
                      const estaActiva = m.activo !== false;
                      const puedeCambiarEstado = puedeCambiarEstadoMateria(role, m);

                      return (
                        <tr
                          key={m.id}
                          className={!estaActiva ? 'opacity-50' : ''}
                        >
                          <td className="px-3 py-3">
                            <span className="fw-bold d-block">
                              {m.nombre}
                            </span>

                            {!estaActiva && (
                              <span className="small" style={{ color: 'var(--ar-acero)' }}>
                                Materia inactiva
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3">
                            <span
                              className="badge rounded-pill fw-semibold border"
                              style={{
                                color: 'var(--ar-profundo)',
                                background: 'color-mix(in srgb, var(--ar-neblina) 18%, white)',
                                borderColor: 'var(--seige-borde)',
                              }}
                            >
                              {m.prefijo}
                            </span>
                          </td>

                          <td className="px-3 py-3">
                            <article className="d-flex align-items-center gap-2">
                              <i
                                className="bi bi-folder2-open"
                                style={{ color: 'var(--ar-acero)' }}
                              />

                              {m.documentoMateriaId ? (
                                <button
                                  type="button"
                                  title={nombreVisibleMateria(m)}
                                  className="btn btn-link p-0 text-decoration-none text-start"
                                  style={{
                                    color: 'var(--ar-azul)',
                                    maxWidth: '16rem',
                                  }}
                                  disabled={documentoDescargando !== null}
                                  onClick={() => void handleDescargarDocumento(m)}
                                >
                                  {documentoDescargando === m.documentoMateriaId ? (
                                    <>
                                      <span className="spinner-border spinner-border-sm me-1" />
                                      Descargando {progresoDescarga}%
                                    </>
                                  ) : (
                                    <span className="text-break">
                                      {acortarNombreArchivo(nombreVisibleMateria(m))}
                                    </span>
                                  )}
                                </button>
                              ) : (
                                <span
                                  className="small"
                                  style={{ color: 'var(--ar-acero)' }}
                                >
                                  Sin plan adjunto
                                </span>
                              )}
                            </article>
                          </td>

                          <td className="px-3 py-3">
                            <article className="d-flex justify-content-end align-items-center gap-3">
                              {esTroncoComunSoloLectura(role, m) ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-link p-0 text-decoration-none fw-semibold"
                                    style={{ color: 'var(--ar-azul)' }}
                                    onClick={() => setModal({ tipo: 'ver', materia: m })}
                                    title="Ver materia de tronco común"
                                  >
                                    <i className="bi bi-eye me-1" />
                                    Ver
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-link p-0 text-decoration-none fw-semibold"
                                    style={{ color: 'var(--ar-azul)' }}
                                    disabled={!estaActiva}
                                    onClick={() => setModal({ tipo: 'duplicar', materia: m })}
                                    title="Crear una copia editable para tu plantel"
                                  >
                                    <i className="bi bi-copy me-1" />
                                    Duplicar
                                  </button>
                                </>
                              ) : (
                              <button
                                type="button"
                                className="btn btn-link p-0 text-decoration-none fw-semibold"
                                style={{ color: 'var(--ar-azul)' }}
                                disabled={!estaActiva}
                                onClick={() => setModal({ tipo: 'editar', materia: m })}
                                title="Editar materia"
                              >
                                <i className="bi bi-pencil me-1" />
                                Editar
                              </button>
                              )}

                              {puedeCambiarEstado && (
                                estaActiva ? (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-link text-decoration-none p-0 fw-semibold"
                                    style={{ color: '#b42318' }}
                                    onClick={() => abrirConfirmacionEliminacion(m)}
                                  >
                                    Desactivar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-link text-decoration-none p-0 fw-semibold"
                                    style={{ color: 'var(--seige-exito)' }}
                                    onClick={() => void handleActivate(m)}
                                  >
                                    Reactivar
                                  </button>
                                )
                              )}
                            </article>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </article>

              {/* Móvil: filas con apariencia de tarjetas del directorio */}
              <article className="d-md-none">
                {filtradas.map((m) => {
                  const estaActiva = m.activo !== false;
                  const puedeCambiarEstado = puedeCambiarEstadoMateria(role, m);

                  return (
                    <article
                      key={m.id}
                      className={`p-3 border-bottom ${!estaActiva ? 'opacity-50' : ''}`}
                    >
                      {/* Nombre y prefijo */}
                      <article className="d-flex justify-content-between align-items-start gap-2 mb-3">
                        <article className="min-w-0">
                          <span className="fw-bold d-block mb-1">
                            {m.nombre}
                          </span>

                          <span
                            className="small"
                            style={{ color: 'var(--ar-acero)' }}
                          >
                            {m.prefijo}
                          </span>
                        </article>

                        <span
                          className="badge rounded-pill flex-shrink-0"
                          style={{
                            color: estaActiva
                              ? 'color-mix(in srgb, var(--seige-exito) 75%, black)'
                              : 'var(--ar-acero)',
                            background: estaActiva
                              ? 'color-mix(in srgb, var(--seige-exito) 14%, white)'
                              : 'color-mix(in srgb, var(--ar-acero) 15%, white)',
                          }}
                        >
                          {estaActiva ? 'Activa' : 'Inactiva'}
                        </span>
                      </article>

                      {/* Plan de estudio */}
                      <article className="d-flex align-items-start justify-content-between gap-3 mb-3">
                        <span
                          className="small fw-semibold flex-shrink-0"
                          style={{ color: 'var(--ar-acero)' }}
                        >
                          Plan de estudio
                        </span>

                        {m.documentoMateriaId ? (
                          <button
                            type="button"
                            className="btn btn-link p-0 text-decoration-none text-end small"
                            style={{ color: 'var(--ar-azul)', maxWidth: '65%' }}
                            disabled={documentoDescargando !== null}
                            onClick={() => void handleDescargarDocumento(m)}
                          >
                            {documentoDescargando === m.documentoMateriaId ? (
                              <>
                                <span className="spinner-border spinner-border-sm me-1" />
                                {progresoDescarga}%
                              </>
                            ) : (
                              acortarNombreArchivo(nombreVisibleMateria(m))
                            )}
                          </button>
                        ) : (
                          <span
                            className="small text-end"
                            style={{ color: 'var(--ar-acero)' }}
                          >
                            Sin plan adjunto
                          </span>
                        )}
                      </article>

                      {/* Acciones */}
                      <article className="d-flex flex-wrap align-items-center gap-3">
                        {esTroncoComunSoloLectura(role, m) ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-link p-0 text-decoration-none fw-semibold"
                              style={{ color: 'var(--ar-azul)' }}
                              onClick={() => setModal({ tipo: 'ver', materia: m })}
                              title="Ver materia de tronco común"
                            >
                              <i className="bi bi-eye me-1" />
                              Ver
                            </button>
                            <button
                              type="button"
                              className="btn btn-link p-0 text-decoration-none fw-semibold"
                              style={{ color: 'var(--ar-azul)' }}
                              disabled={!estaActiva}
                              onClick={() => setModal({ tipo: 'duplicar', materia: m })}
                              title="Crear una copia editable para tu plantel"
                            >
                              <i className="bi bi-copy me-1" />
                              Duplicar
                            </button>
                          </>
                        ) : (
                        <button
                          type="button"
                          className="btn btn-link p-0 text-decoration-none fw-semibold"
                          style={{ color: 'var(--ar-azul)' }}
                          disabled={!estaActiva}
                          onClick={() => setModal({ tipo: 'editar', materia: m })}
                          title="Editar materia"
                        >
                          <i className="bi bi-pencil me-1" />
                          Editar
                        </button>
                        )}

                        {puedeCambiarEstado && (
                          estaActiva ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger fw-semibold"
                              onClick={() => abrirConfirmacionEliminacion(m)}
                            >
                              Desactivar
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success fw-semibold"
                              onClick={() => void handleActivate(m)}
                            >
                              Reactivar
                            </button>
                          )
                        )}
                      </article>
                    </article>
                  );
                })}
              </article>
            </>
          )}
        </section>
      </main>

      {/* Modal de materia */}
      {modal && (
        <ModalMateria
          key={modal.tipo === 'nueva' ? 'nueva' : `${modal.tipo}-${modal.materia.id}`}
          materia={modal.tipo === 'nueva' ? null : modal.materia}
          modo={modal.tipo}
          onCerrar={() => setModal(null)}
          onGuardar={handleGuardar}
        />
      )}

      {/* Confirmación de desactivación */}
      {confirmDeactivate &&
        createPortal(
          <article
            className="modal show d-block"
            tabIndex={-1}
            role="presentation"
            onClick={() => setConfirmDeactivate(null)}
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              zIndex: 1055,
            }}
          >
            <article
              className="modal-dialog modal-dialog-centered"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="mat-deactivate-title"
              onClick={(event) => event.stopPropagation()}
            >
              <article className="modal-content border-0 shadow rounded-4 overflow-hidden">
                <header
                  className="modal-header text-white border-0"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--ar-profundo), color-mix(in srgb, var(--ar-profundo) 60%, var(--ar-azul)))',
                  }}
                >
                  <article>
                    <h5
                      className="modal-title fw-bold"
                      id="mat-deactivate-title"
                    >
                      Confirmar desactivación
                    </h5>
                    <p className="mb-0 small opacity-75">
                      {confirmDeactivate.nombre}
                    </p>
                  </article>
                </header>

                <section className="modal-body py-4">
                  <p className="mb-2">
                    ¿Deseas desactivar la materia{' '}
                    <strong>{confirmDeactivate.nombre}</strong>?
                  </p>
                  <p className="mb-0 text-secondary small">
                    No se elimina su información, solo deja de estar disponible para asignarse.
                  </p>
                </section>

                <footer className="modal-footer border-0 pt-0">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setConfirmDeactivate(null)}
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void handleDeactivate(confirmDeactivate)}
                  >
                    Desactivar
                  </button>
                </footer>
              </article>
            </article>
          </article>,
          document.body,
        )}

      <Toast toast={toast} onCerrar={cerrarToast} />
    </article>
  );
}