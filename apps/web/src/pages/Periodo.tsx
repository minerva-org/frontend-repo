
import { useEffect, useState } from 'react';

import {
  obtenerPeriodos,
  crearPeriodo,
} from '../services/periodoService';

import type {
  Periodo,
  PeriodoRequest,
} from '../types/PeriodoTypes';

const formularioInicial: PeriodoRequest = {
  descripcion: 'AGO-DIC',
  curso: String(new Date().getFullYear()),
  fechaInicio: '',
  fechaFin: '',
};

export default function Periodos() {
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const [mostrarModal, setMostrarModal] = useState(false);
  const [formulario, setFormulario] =
    useState<PeriodoRequest>(formularioInicial);
  const [guardando, setGuardando] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState('');

  const año = formulario.curso;
  const limitesFechas = formulario.descripcion === 'ENE-JUN' ?
    { inicio: `${año}-01-01`, fin: `${año}-06-30` } :
    { inicio: `${año}-08-01`, fin: `${año}-12-31` };

  useEffect(() => {
    cargarPeriodos();
  }, []);

  async function cargarPeriodos() {
    try {
      setCargando(true);
      setError('');

      const datos = await obtenerPeriodos();
      setPeriodos(datos);
    } catch {
      setError('No fue posible cargar los periodos académicos.');
    } finally {
      setCargando(false);
    }
  }

  function formatearFecha(fecha: string) {
    return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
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

      cerrarModal();
    } catch (error: unknown) {
      const respuesta = error as {
        response?: {
          data?: {
            message?: string;
            error?: string;
          };
        };
      };

      setErrorFormulario(
        respuesta.response?.data?.message ||
        respuesta.response?.data?.error ||
        'No fue posible registrar el periodo académico. Verifica los datos.',
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <main className="container-fluid py-4">
      <article className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <article>
          <h2 className="fw-bold mb-1">Periodos Académicos</h2>
        </article>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setMostrarModal(true)}
        >
          <i className="bi bi-plus-lg me-2"></i>
          Crear Periodo Académico
        </button>
      </article>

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
                onClick={cargarPeriodos}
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
                  </tr>
                </thead>

                <tbody>
                  {periodos.map((periodo) => (
                    <tr key={periodo.id}>
                      <td className="fw-semibold">
                        {periodo.descripcion}
                      </td>
                      <td>{periodo.curso}</td>
                      <td>{formatearFecha(periodo.fechaInicio)}</td>
                      <td>{formatearFecha(periodo.fechaFin)}</td>
                    </tr>
                  ))}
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
    </main>
  );
}
