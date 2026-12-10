
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';

import Toast, {type ToastData } from '../components/common/Toast.tsx';
import AppPageHeader from '../components/common/AppPageHeader.tsx';

import {
  obtenerPeriodos,
  crearPeriodo,
  obtenerPeriodoActual,
  cambiarPeriodoActual,
  actualizarPeriodo,
  eliminarPeriodo,
} from '../services/periodoService';

import type {
  Periodo,
  PeriodoRequest,
  PeriodoActual,
} from '../types/PeriodoTypes';

const formularioInicial: PeriodoRequest = {
  descripcion: 'AGO-DIC',
  curso: String(new Date().getFullYear()),
  fechaInicio: '',
  fechaFin: '',
};

function obtenerFechaLocal(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mazatlan',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatearFecha(fecha: string | null): string {
  if (!fecha) return 'No registrada';

  return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function obtenerEstadoPeriodo(
  periodo: Periodo,
  hoy: string,
  esPeriodoActual: boolean,
) {
  if (!periodo.fechaInicio || !periodo.fechaFin) {
    return {
      texto: 'Fechas pendientes',
      clase: 'text-bg-secondary',
    };
  }

  if (hoy < periodo.fechaInicio) {
    return {
      texto: esPeriodoActual ? 'Activo (próximo)' : 'Próximo',
      clase: 'text-bg-warning',
    };
  }

  if (hoy > periodo.fechaFin) {
    return {
      texto: 'Finalizado',
      clase: 'text-bg-secondary',
    };
  }

  return {
    texto: esPeriodoActual ? 'Activo' : 'En curso',
    clase: 'text-bg-success',
  };
}

function obtenerMensajeError(error: unknown, mensajeDefault: string) {
  const respuesta = error as {
    response?: {
      data?: {
        mensaje?: string;
        message?: string;
        error?: string;
      };
    };
  };

  return (
    respuesta.response?.data?.mensaje ||
    respuesta.response?.data?.message ||
    respuesta.response?.data?.error ||
    mensajeDefault
  );
}

export default function Periodos() {
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [configuracionPeriodo, setConfiguracionPeriodo] = useState<PeriodoActual | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  const [formulario, setFormulario] = useState<PeriodoRequest>(formularioInicial);
  const [guardando, setGuardando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState('');

  const [mostrarModalEdicion, setMostrarModalEdicion] = useState(false);
  const[periodoEditando, setPeriodoEditando] = useState<Periodo | null>(null);

  const [mostrarModalDesactivacion, setMostrarModalDesactivacion] = useState(false);

  const [fechaEdicion,setFechaEdicion] = useState({fechaInicio: '', fechaFin: '', });
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [errorEdicion, setErrorEdicion] = useState('');

  const [toast, setToast] = useState<ToastData | null>(null);
  const cerrarToast = useCallback(() => { setToast(null);}, []);

  const [procesando, setProcesando] = useState(false);

  const [periodoEliminando, setPeriodoEliminando] = useState<Periodo | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const hoy = obtenerFechaLocal();
  const año = formulario.curso;

  const limitesFechas = formulario.descripcion === 'ENE-JUN'
    ? { inicio: `${año}-01-01`, fin: `${año}-06-30` }
    : { inicio: `${año}-08-01`, fin: `${año}-12-31` };

  const limitesEdicion = periodoEditando
  ? periodoEditando.descripcion === 'ENE-JUN'
    ? {
        inicio: `${periodoEditando.curso}-01-01`,
        fin: `${periodoEditando.curso}-06-30`,
      }
    : {
        inicio: `${periodoEditando.curso}-08-01`,
        fin: `${periodoEditando.curso}-12-31`,
      }
  : null;

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    try {
      setCargando(true);
      setError('');

      const [datosPeriodos, configuracion] = await Promise.all([
        obtenerPeriodos(),
        obtenerPeriodoActual(),
      ]);

      setPeriodos(datosPeriodos);
      setConfiguracionPeriodo(configuracion);
    } catch {
      setError('No fue posible cargar la información de los periodos académicos.');
    } finally {
      setCargando(false);
    }
  }

  function actualizarFormulario(
    campo: keyof PeriodoRequest,
    valor: string,
  ) {
    setFormulario((actual) => ({
      ...actual,
      [campo]: valor,
    }));
  }

  function cerrarModal() {
    if (guardando) return;

    setMostrarModal(false);
    setFormulario(formularioInicial);
    setErrorFormulario('');
  }

  async function guardarPeriodo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setGuardando(true);
      setErrorFormulario('');

      const nuevoPeriodo = await crearPeriodo(formulario);

      setPeriodos((actuales) => [...actuales, nuevoPeriodo]);

      setMostrarModal(false);
      setFormulario(formularioInicial);
      setErrorFormulario('');
      setToast({
        mensaje: 'El periodo se creó correctamente.',
        tipo: 'exito',
      });
    } catch (error: unknown) {
      setErrorFormulario(
        obtenerMensajeError(
          error,
          'No fue posible registrar el periodo académico. Verifica los datos.',
        ),
      );
    } finally {
      setGuardando(false);
    }
  }

  function abrirModalEdicion(periodo: Periodo) {
  setPeriodoEditando(periodo);

  setFechaEdicion({
    fechaInicio: periodo.fechaInicio || '',
    fechaFin: periodo.fechaFin || '',
  });

  setErrorEdicion('');
  setMostrarModalEdicion(true);
}

function cerrarModalEdicion() {
  if (guardandoEdicion) return;

  setMostrarModalEdicion(false);
  setPeriodoEditando(null);
  setFechaEdicion({
    fechaInicio: '',
    fechaFin: '',
  });
  setErrorEdicion('');
}

async function guardarEdicion(event: SubmitEvent) {
  event.preventDefault();

  if (!periodoEditando) return;

  const mismasFechas = fechaEdicion.fechaInicio === (periodoEditando.fechaInicio || '') && fechaEdicion.fechaFin === (periodoEditando.fechaFin || '');

  if (mismasFechas) {
    setMostrarModalEdicion(false);
    setPeriodoEditando(null);
    setToast({
      mensaje: 'No se realizaste cambios en las fechas del periodo.',
      tipo: 'advertencia',
    });
    return;
  }

  if (fechaEdicion.fechaInicio >= fechaEdicion.fechaFin) {
    setErrorEdicion(
      'La fecha de finalización debe ser posterior a la fecha de inicio.',
    );
    return;
  }

  try {
    setGuardandoEdicion(true);
    setErrorEdicion('');

    const periodoActualizado = await actualizarPeriodo(
      periodoEditando.id,
      fechaEdicion,
    );

    setPeriodos((actuales) =>
      actuales.map((periodo) =>
        periodo.id === periodoActualizado.id
          ? periodoActualizado
          : periodo,
      ),
    );

    setMostrarModalEdicion(false);
    setPeriodoEditando(null);
    setFechaEdicion({
      fechaInicio: '',
      fechaFin: '',
    });
    setToast({
      mensaje: 'Las fechas del periodo se actualizaron correctamente.',
      tipo: 'exito',
    });
  } catch (error: unknown) {
    setErrorEdicion(
      obtenerMensajeError(
        error,
        'No fue posible actualizar las fechas del periodo.',
      ),
    );
  } finally {
    setGuardandoEdicion(false);
  }
}

  async function confirmarEliminacion() {
    if (!periodoEliminando) return;

    try {
      setEliminando(true);
      await eliminarPeriodo(periodoEliminando.id);
      setPeriodos((actuales) => actuales.filter((periodo) => periodo.id !== periodoEliminando.id));
      setToast({ mensaje: 'Periodo Eliminado Exitosamente', tipo: 'exito' });
    } catch (error: unknown) {
      setToast({
        mensaje: obtenerMensajeError(error, 'No fue posible eliminar el periodo.'),
        tipo: 'error',
      });
    } finally {
      setEliminando(false);
      setPeriodoEliminando(null);
    }
  }

  async function manejarCambioPeriodo() {
    if (!siguientePeriodo) return;

    try {
      setProcesando(true);

      const configuracion = await cambiarPeriodoActual(siguientePeriodo.id);

      setConfiguracionPeriodo(configuracion);
      setMostrarModalDesactivacion(false);

      setToast({
        mensaje: `El periodo cambió correctamente a ${siguientePeriodo.descripcion} ${siguientePeriodo.curso}.`,
        tipo: 'exito',
      });

      await cargarDatos();
    } catch (error: unknown) {
      setToast({
        mensaje: obtenerMensajeError(
          error,
          'No fue posible cambiar el periodo académico.',
        ),
        tipo: 'error',
      });
    } finally {
      setProcesando(false);
    }
  }

  const periodoActual = periodos.find(
    (periodo) => periodo.id === configuracionPeriodo?.valor,
  );

  const siguientePeriodo = periodoActual?.fechaFin  ? periodos.filter(
        (periodo) =>
          periodo.fechaInicio &&
          periodo.fechaFin &&
          periodo.fechaInicio > periodoActual.fechaFin,
      )
      .sort((a, b) =>
        a.fechaInicio.localeCompare(b.fechaInicio),
      )[0] ?? null
  : null;



  const puedeCambiarPeriodo = Boolean(
  periodoActual?.fechaFin &&
  hoy >= periodoActual.fechaFin &&
  siguientePeriodo,
);

  return (
    <>
    
      <AppPageHeader title="Periodos Académicos" />
      
      <main className="container-fluid py-4">
        <header className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <article>
            <h2 className="fw-bold mb-1">Periodos Académicos</h2>
            <p className="text-secondary mb-0">
              Administra los periodos escolares de la institución.
            </p>
          </article>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setMostrarModal(true)}
          >
            <i className="bi bi-plus-lg me-2"></i>
            Crear Periodo Académico
          </button>
        </header>

        <Toast toast={toast} onCerrar={cerrarToast} />

        <section className="card bg-white border border-2 shadow-sm mb-4">
          <article className="card-body p-4">
            <article className="d-flex flex-wrap justify-content-between align-items-start gap-3">
              <article>
                <article className="d-flex align-items-center gap-2 mb-3 pb-3 border-bottom">
                  <i className="bi bi-calendar-check fs-4 text-primary"></i>
                  <h5 className="fw-bold mb-0">Periodo Actual</h5>
                </article>

                {cargando ? (
                  <span className="text-secondary">Consultando periodo...</span>
                ) : periodoActual ? (
                  <>
                    <h3 className="fw-bold mb-1">
                      {periodoActual.descripcion}{' '}
                      {periodoActual.curso}
                    </h3>

                    <p className="text-secondary mb-2">
                      {formatearFecha(periodoActual.fechaInicio)}
                      {' — '}
                      {formatearFecha(periodoActual.fechaFin)}
                    </p>

                    <span
                      className={`badge ${
                        obtenerEstadoPeriodo(periodoActual, hoy,true).clase
                      }`}
                    >
                      {obtenerEstadoPeriodo(periodoActual, hoy,true).texto}
                    </span>

                    {periodoActual.fechaInicio &&
                      hoy < periodoActual.fechaInicio && (
                        <span className="badge text-bg-warning ms-2">
                          Configurado anticipadamente
                        </span>
                      )}

                    {periodoActual.fechaFin &&
                      hoy >= periodoActual.fechaFin &&
                      !siguientePeriodo && (
                        <div className="alert alert-info d-flex align-items-center gap-2 mt-3 mb-0">
                          <i className="bi bi-info-circle-fill"></i>
                          <div>
                            <strong>No hay un periodo siguiente disponible.</strong>
                            {' '}Debes registrar el próximo periodo académico antes de poder realizar el cambio.
                          </div>
                        </div>
                    )}
                  </>
                ) : (
                  <>
                    <h5 className="fw-semibold mb-1">Sin periodo activo</h5>
                    <p className="text-secondary mb-0">
                      No hay un periodo escolar seleccionado actualmente.
                    </p>
                  </>
                )}
              </article>

              {!cargando && periodoActual && puedeCambiarPeriodo && (
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={() => setMostrarModalDesactivacion(true)}
                  disabled={procesando}
                >
                  {procesando ? (
                    <span className="spinner-border spinner-border-sm me-2"></span>
                  ) : (
                    <i className="bi bi-arrow-left-right me-2"></i>
                  )}
                  Desactivar periodo
                </button>
              )}
            </article>

            
          </article>
        </section>

        {/* Listado */}
        <section className="card border-0 shadow-sm">
          <article className="card-body">
            {cargando ? (
              <article className="d-flex justify-content-center py-5">
                <article className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Cargando...</span>
                </article>
              </article>
            ) : error ? (
              <article className="alert alert-danger mb-0" role="alert">
                {error}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger ms-3"
                  onClick={cargarDatos}
                >
                  Reintentar
                </button>
              </article>
            ) : periodos.length === 0 ? (
              <article className="text-center py-5">
                <i className="bi bi-calendar2-x fs-1 text-secondary"></i>
                <h6 className="fw-semibold mt-3">
                  No hay periodos registrados
                </h6>
                <p className="text-secondary mb-0">
                  Todavía no se han registrado periodos académicos.
                </p>
              </article>
            ) : (
              <article className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Periodo</th>
                      <th>Curso</th>
                      <th>Fecha de inicio</th>
                      <th>Fecha de finalización</th>
                      <th>Estado</th>
                      <th></th>
                    </tr>
                  </thead>

                  <tbody>
                    {periodos.map((periodo) => {
                      const esPeriodoActual = configuracionPeriodo?.valor === periodo.id;
                      const estado = obtenerEstadoPeriodo(periodo, hoy,esPeriodoActual);


                      return (
                        <tr key={periodo.id}>
                          <td className="fw-semibold">
                            {periodo.descripcion}
                            {esPeriodoActual && (
                              <span className="badge bg-success ms-2">
                                Activo
                              </span>
                            )}
                          </td>

                          <td>{periodo.curso}</td>

                          <td>{formatearFecha(periodo.fechaInicio)}</td>

                          <td>{formatearFecha(periodo.fechaFin)}</td>

                          <td>
                            <span className={`badge ${estado.clase}`}>
                              {estado.texto}
                            </span>
                          </td>
                          <td className="text-center">
                            {periodo.fechaInicio && hoy < periodo.fechaInicio && (
                              <article className="d-inline-flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  title="Editar fechas"
                                  aria-label={`Editar fechas de ${periodo.descripcion} ${periodo.curso}`}
                                  onClick={() => abrirModalEdicion(periodo)}
                                >
                                  <i className="bi bi-pencil"></i>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger"
                                  title="Eliminar periodo"
                                  aria-label={`Eliminar ${periodo.descripcion} ${periodo.curso}`}
                                  onClick={() => setPeriodoEliminando(periodo)}
                                >
                                  <i className="bi bi-trash"></i>
                                </button>
                              </article>
                            )}
                          </td>

                        
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </article>
            )}
          </article>

          {!cargando && !error && periodos.length > 0 && (
            <article className="card-footer bg-white text-secondary small">
              Total de periodos registrados: {periodos.length}
            </article>
          )}
        </section>

        {/* Confirmación de eliminación */}
        {periodoEliminando && (
          <>
            <article
              className="modal fade show d-block"
              tabIndex={-1}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="tituloEliminar"
            >
              <article className="modal-dialog modal-dialog-centered">
                <article className="modal-content border-0 shadow">
                  <article className="modal-header text-white" style={{ backgroundColor: '#b42318' }}>
                    <h5 className="modal-title fw-bold text-white" id="tituloEliminar">
                      Eliminar periodo
                    </h5>
                  </article>
                  <article className="modal-body">
                    <p className="mb-0">
                      ¿Deseas eliminar el periodo{' '}
                      <strong>{periodoEliminando.descripcion} {periodoEliminando.curso}</strong>?
                      Esta acción no se puede deshacer.
                    </p>
                  </article>
                  <article className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setPeriodoEliminando(null)}
                      disabled={eliminando}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => void confirmarEliminacion()}
                      disabled={eliminando}
                    >
                      {eliminando ? 'Eliminando...' : 'Eliminar'}
                    </button>
                  </article>
                </article>
              </article>
            </article>
            <article className="modal-backdrop fade show"></article>
          </>
        )}

        {/* Modal de creación */}
        {mostrarModal && (
          <>
            <article
              className="modal fade show d-block"
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tituloModal"
            >
              <article className="modal-dialog modal-dialog-centered">
                <article className="modal-content border-0 shadow">
                  <article className="modal-header">
                    <h5 className="modal-title fw-bold" id="tituloModal">
                      Crear Periodo Académico
                    </h5>

                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Cerrar"
                      onClick={cerrarModal}
                      disabled={guardando}
                    ></button>
                  </article>

                  <form onSubmit={guardarPeriodo}>
                    <article className="modal-body">
                      {errorFormulario && (
                        <article className="alert alert-danger" role="alert">
                          {errorFormulario}
                        </article>
                      )}

                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Semestre
                        </label>

                        <select
                          className="form-select"
                          value={formulario.descripcion}
                          onChange={(e) =>
                            setFormulario((actual) => ({
                              ...actual,
                              descripcion: e.target.value,
                              fechaInicio: '',
                              fechaFin: '',
                            }))
                          }
                          required
                        >
                          <option value="ENE-JUN">ENE-JUN</option>
                          <option value="AGO-DIC">AGO-DIC</option>
                        </select>
                      </article>

                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Curso escolar
                        </label>

                        <input
                          type="number"
                          className="form-control"
                          value={formulario.curso}
                          onChange={(e) =>
                            setFormulario((actual) => ({
                              ...actual,
                              curso: e.target.value,
                              fechaInicio: '',
                              fechaFin: '',
                            }))
                          }
                          min="2000"
                          max="9999"
                          required
                        />
                      </article>

                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Fecha de inicio
                        </label>

                        <input
                          type="date"
                          className="form-control"
                          value={formulario.fechaInicio}
                          min={limitesFechas.inicio}
                          max={limitesFechas.fin}
                          onChange={(e) =>
                            setFormulario((actual) => ({
                              ...actual,
                              fechaInicio: e.target.value,
                              fechaFin: '',
                            }))
                          }
                          required
                        />
                      </article>

                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Fecha de finalización
                        </label>

                        <input
                          type="date"
                          className="form-control"
                          value={formulario.fechaFin}
                          min={formulario.fechaInicio || limitesFechas.inicio}
                          max={limitesFechas.fin}
                          onChange={(e) =>
                            actualizarFormulario('fechaFin', e.target.value)
                          }
                          required
                        />
                      </article>
                    </article>

                    <article className="modal-footer">
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={cerrarModal}
                        disabled={guardando}
                      >
                        Cancelar
                      </button>

                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={guardando}
                      >
                        {guardando ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Guardando...
                          </>
                        ) : (
                          <>
                            <i className="bi bi-check-lg me-2"></i>
                            Guardar periodo
                          </>
                        )}
                      </button>
                    </article>
                  </form>
                </article>
              </article>
            </article>

            <article
              className="modal-backdrop fade show"
              onClick={cerrarModal}
            ></article>
          </>
        )}

        {/* Modal de edición de fechas */}
        {mostrarModalEdicion && periodoEditando && limitesEdicion && (
          <>
            <article
              className="modal fade show d-block"
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tituloModalEdicion"
            >
              <article className="modal-dialog modal-dialog-centered">
                <article className="modal-content border-0 shadow">
                  <article className="modal-header">
                    <h5 className="modal-title fw-bold" id="tituloModalEdicion">
                      Editar fechas del periodo
                    </h5>

                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Cerrar"
                      onClick={cerrarModalEdicion}
                      disabled={guardandoEdicion}
                    ></button>
                  </article>

                  <form onSubmit={guardarEdicion}>
                    <article className="modal-body">
                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Periodo académico
                        </label>

                        <input
                          type="text"
                          className="form-control"
                          value={`${periodoEditando.descripcion} ${periodoEditando.curso}`}
                          disabled
                        />
                      </article>

                      {errorEdicion && (
                        <article className="alert alert-danger" role="alert">
                          {errorEdicion}
                        </article>
                      )}

                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Fecha de inicio
                        </label>

                        <input
                          type="date"
                          className="form-control"
                          value={fechaEdicion.fechaInicio}
                          min={limitesEdicion.inicio > hoy
                            ? limitesEdicion.inicio
                            : hoy}
                          max={limitesEdicion.fin}
                          onChange={(e) =>
                            setFechaEdicion((actual) => ({
                              ...actual,
                              fechaInicio: e.target.value,
                            }))
                          }
                          required
                        />
                      </article>

                      <article className="mb-3">
                        <label className="form-label fw-semibold">
                          Fecha de finalización
                        </label>

                        <input
                          type="date"
                          className="form-control"
                          value={fechaEdicion.fechaFin}
                          min={
                            fechaEdicion.fechaInicio > hoy
                              ? fechaEdicion.fechaInicio
                              : hoy
                          }
                          max={limitesEdicion.fin}
                          onChange={(e) =>
                            setFechaEdicion((actual) => ({
                              ...actual,
                              fechaFin: e.target.value,
                            }))
                          }
                          required
                        />
                      </article>

                      <p className="text-secondary small mb-0">
                        Solo puedes modificar las fechas mientras el periodo
                        todavía no haya comenzado.
                      </p>
                    </article>

                    <article className="modal-footer">
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={cerrarModalEdicion}
                        disabled={guardandoEdicion}
                      >
                        Cancelar
                      </button>

                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={guardandoEdicion}
                      >
                        {guardandoEdicion ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Guardando...
                          </>
                        ) : (
                          <>
                            <i className="bi bi-check-lg me-2"></i>
                            Guardar cambios
                          </>
                        )}
                      </button>
                    </article>
                  </form>
                </article>
              </article>
            </article>

            <article
              className="modal-backdrop fade show"
              onClick={cerrarModalEdicion}
            ></article>
          </>
        )}


      {/* Modal de confirmación de desactivación */}
      {mostrarModalDesactivacion && periodoActual && (
        <>
          <article
            className="modal fade show d-block"
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="tituloDesactivarPeriodo"
          >
            <article className="modal-dialog modal-dialog-centered">
              <article className="modal-content border-0 shadow rounded-4 overflow-hidden">
                <article
                  className="modal-header text-white"
                  style={{ backgroundColor: 'var(--ar-profundo)' }}
                >
                  <h5
                    className="modal-title fw-bold text-white"
                    id="tituloDesactivarPeriodo"
                  >
                    Desactivar periodo académico
                  </h5>
                </article>

                <article className="modal-body py-4">
                  <p className="mb-2">
                    ¿Estás seguro de que deseas desactivar el periodo{' '}
                    <strong>
                      {periodoActual.descripcion} {periodoActual.curso}
                    </strong>?
                  </p>

                  <p className="text-secondary mb-0">
                    El sistema dejará de utilizar este periodo como periodo
                    académico activo y activara el mas próximo. Esta acción no elimina su información
                    ni su historial.
                  </p>
                </article>

                <article className="modal-footer border-0">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setMostrarModalDesactivacion(false)}
                    disabled={procesando}
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={procesando}
                    onClick={async () => {
                      await manejarCambioPeriodo();
                      // El modal se cierra únicamente si la operación tuvo éxito.
                    }}
                  >
                    {procesando ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" />
                        Desactivando...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-power me-2" />
                        Confirmar desactivación
                      </>
                    )}
                  </button>
                </article>
              </article>
            </article>
          </article>

          <article className="modal-backdrop fade show" />
        </>
      )}

      </main>

      </>
    );
}
