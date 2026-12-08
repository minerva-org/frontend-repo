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
import { acortarNombreArchivo, nombreVisibleMateria, puedeCambiarEstadoMateria } from '../utils/materiaPermisos.ts';

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

type EstadoModal = { tipo: 'nueva' } | { tipo: 'editar'; materia: Materia } | null;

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
      setModal(null);
      setToast({
        mensaje:'Materia guardada correctamente.',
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

return (
    <article className="min-vh-100 bg-body text-body">
      <header
        className="sticky-top d-flex align-items-center justify-content-between gap-3 px-3 py-2 text-white"
        style={{
          background:
            'var(--ar-profundo)',
        }}
      >
        <article className="d-flex align-items-center gap-2">
          <button
            className="btn btn-link text-white p-1"
            onClick={toggleSidebar}
            title="Mostrar u ocultar menú"
            aria-label="Mostrar u ocultar menú"
          >
            <SidebarToggleIcon className="fs-4" />
          </button>

          <span className="fw-bold fs-5">Materias</span>
        </article>
      </header>

      <main className="container-xl d-flex flex-column gap-3 py-4">
        {/* Encabezado */}
        <section
          className="p-4 text-white rounded-3"
          style={{
            background:
              'var(--ar-profundo)',
          }}
        >
          <h1 className="h4 fw-bold mb-2">
            Catálogo de materias
          </h1>

          <p className="mb-0 small opacity-75">
            Registro y mantenimiento de materias, prefijos y planes de estudio.
          </p>
        </section>

        {/* Búsqueda y acciones */}
        <section className="d-flex flex-column flex-md-row align-items-md-center gap-3">
          <article className="position-relative flex-grow-1">
            <i
              className="bi bi-search position-absolute top-50 start-0 translate-middle-y ms-3"
              style={{ color: 'var(--seige-texto-secundario)' }}
            />

            <input
              className="form-control ps-5"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar materia..."
              aria-label="Buscar materias"
            />
          </article>

          {(role === 'directorPlantel' || role === 'directorGeneral') && (
            <button
              className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2 text-nowrap"
              type="button"
              onClick={() => setModal({ tipo: 'nueva' })}
            >
              <i className="bi bi-plus-lg" />
              Nueva materia
            </button>
          )}
        </section>

        {/* Tabla */}
        <section className="card bg-white border shadow-sm overflow-hidden">
          {error && (
            <article
              className="alert alert-danger rounded-0 mb-0"
              role="alert"
            >
              {error}
            </article>
          )}

          {cargando ? (
            <article
              className="text-center py-5"
              style={{ color: 'var(--seige-texto-secundario)' }}
            >
              <article
                className="spinner-border spinner-border-sm me-2"
                role="status"
                aria-hidden="true"
              />
              Cargando materias...
            </article>
          ) : filtradas.length === 0 ? (
            <p
              className="text-center py-5 px-3 mb-0"
              style={{ color: 'var(--seige-texto-secundario)' }}
            >
              {busqueda
                ? `No hay materias que coincidan con "${busqueda}".`
                : 'Aún no hay materias.'}
            </p>
          ) : (
            <article className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead className="table-light text-uppercase">
                  <tr>
                    <th scope="col" className="px-3 py-3 text-nowrap">
                      Nombre
                    </th>
                    <th scope="col" className="px-3 py-3 text-nowrap">
                      Prefijo
                    </th>
                    <th scope="col" className="px-3 py-3 text-nowrap">
                      Plan de estudio
                    </th>
                    <th scope="col" className="px-3 py-3 text-nowrap">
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
                        <td className="px-3 py-3 fw-semibold text-nowrap">
                          <span
                            className={
                              !estaActiva
                                ? ''
                                : ''
                            }
                          >
                            {m.nombre}
                          </span>

                          {!estaActiva && (
                            <span className="badge rounded-pill bg-secondary-subtle text-secondary-emphasis ms-2">
                              Inactiva
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 text-nowrap">
                          <span className="badge bg-light text-dark border">
                            {m.prefijo}
                          </span>
                        </td>

                        <td className="px-3 py-3 text-nowrap">
                          <span className="d-inline-flex align-items-center gap-2">
                            <i
                              className="bi bi-folder2-open"
                              style={{
                                color: 'var(--seige-texto-secundario)',
                              }}
                            />

                            {m.documentoMateriaId ? (
                              <button
                                type="button"
                                title={nombreVisibleMateria(m)}
                                className="btn btn-link p-0 text-primary text-decoration-underline text-truncate d-inline-block"
                                style={{ maxWidth: '16rem' }}
                                disabled={documentoDescargando !== null}
                                onClick={async () => {
                                  const documentoId = m.documentoMateriaId!;

                                  setDocumentoDescargando(documentoId);
                                  setProgresoDescarga(0);

                                  try {
                                    await descargarDocumentoMateria(
                                      documentoId,
                                      nombreVisibleMateria(m),
                                      setProgresoDescarga,
                                    );
                                  } catch {
                                    setToast({
                                      mensaje:
                                        'No se pudo descargar el plan de estudio.',
                                      tipo: 'error',
                                    });
                                  } finally {
                                    setDocumentoDescargando(null);
                                    setProgresoDescarga(0);
                                  }
                                }}
                              >
                                {documentoDescargando === m.documentoMateriaId ? (
                                  <>
                                    <span
                                      className="spinner-border spinner-border-sm me-1"
                                      role="status"
                                      aria-hidden="true"
                                    />
                                    Descargando {progresoDescarga}%
                                  </>
                                ) : (
                                  acortarNombreArchivo(
                                    nombreVisibleMateria(m),
                                  )
                                )}
                              </button>
                            ) : (
                              <span
                                title={nombreVisibleMateria(m)}
                                style={{
                                  color: 'var(--seige-texto-secundario)',
                                }}
                              >
                                {acortarNombreArchivo(
                                  nombreVisibleMateria(m),
                                )}
                              </span>
                            )}
                          </span>
                        </td>

                        <td className="px-3 py-3 text-nowrap">
                          <article className="d-flex align-items-center gap-3">
                            <button
                              className="btn btn-link p-0 text-primary text-decoration-none"
                              type="button"
                              disabled={!estaActiva}
                              onClick={() =>
                                setModal({ tipo: 'editar', materia: m })
                              }
                            >
                              <i className="bi bi-pencil me-1" />
                              Editar
                            </button>

                            {estaActiva ? (
                              puedeCambiarEstado && (
                                <button
                                  className="btn btn-link p-0 text-danger text-decoration-none"
                                  type="button"
                                  onClick={() =>
                                    abrirConfirmacionEliminacion(m)
                                  }
                                >
                                  Desactivar
                                </button>
                              )
                            ) : (
                              puedeCambiarEstado && (
                                <button
                                  className="btn btn-link p-0 text-success text-decoration-none"
                                  type="button"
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
          )}
        </section>
      </main>

      {/* Modal de creación o edición */}
      {modal && (
        <ModalMateria
          key={modal.tipo === 'editar' ? modal.materia.id : 'nueva'}
          materia={modal.tipo === 'editar' ? modal.materia : null}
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
                  className="modal-header text-white"
                  style={{
                    background:
                      'var(--ar-profundo)',
                  }}
                >
                  <h5
                    className="modal-title fw-bold"
                    id="mat-deactivate-title"
                  >
                    Confirmar desactivación
                  </h5>
                </header>

                <section className="modal-body py-4">
                  <p className="mb-2">
                    ¿Deseas desactivar la materia{' '}
                    <strong>{confirmDeactivate.nombre}</strong>?
                  </p>

                  <p className="mb-0">
                    Dejará de estar disponible para asignarse.
                  </p>
                </section>

                <footer className="modal-footer border-0 pt-0">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setConfirmDeactivate(null)}
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() =>
                      void handleDeactivate(confirmDeactivate)
                    }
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

