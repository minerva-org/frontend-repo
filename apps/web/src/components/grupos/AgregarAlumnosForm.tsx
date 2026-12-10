import { useMemo, useState, type SubmitEvent } from 'react';
import type { PersonaRecord } from '../../types/PersonaTypes';
import { QRCodeSVG } from 'qrcode.react';

interface AgregarAlumnosFormProps {
  grupoId:string;
  grupoClave: string;
  alumnos: PersonaRecord[];
  alumnosSeleccionados: string[];
  onSubmit: (alumnosIds: string[]) => void;
  onCancel?: () => void;
}

function nombreCompleto(alumno: PersonaRecord): string {
  return `${alumno.nombre} ${alumno.apellidoPaterno} ${alumno.apellidoMaterno ?? ''}`.trim();
}

function normalizeText(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  }

export default function AgregarAlumnosForm({
  grupoId,
  grupoClave,
  alumnos,
  alumnosSeleccionados,
  onSubmit,
  onCancel,
}: AgregarAlumnosFormProps) {
  const [busqueda, setBusqueda] = useState('');
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mostrarQR, setMostrarQR] = useState(false);
  const enlaceInvitacion = `${window.location.origin}/unirse?grupoId=${encodeURIComponent(grupoId)}`;
  const alumnosFiltrados = useMemo(() => {
    const texto = normalizeText(busqueda);

    return alumnos.filter((alumno) => {
      if (alumno.activo !== true) return false;

      if (alumnosSeleccionados.includes(alumno.id)) return false;

      if (seleccionados.includes(alumno.id)) return false;

      const nombre = normalizeText(nombreCompleto(alumno));
      const correo = normalizeText(alumno.email);

      return !texto || nombre.includes(texto) || correo.includes(texto);
    });
  }, [alumnos, alumnosSeleccionados, busqueda, seleccionados]);

  const alumnosElegidos = useMemo(() => alumnos.filter(
      (alumno) =>
        alumno.activo === true && seleccionados.includes(alumno.id)
    ),
  [alumnos, seleccionados]
);

const alumnosVisibles = useMemo(
  () => alumnosFiltrados.slice(0, 50),
  [alumnosFiltrados],
);

  function agregarAlumno(id: string) {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev : [...prev, id]
    );
    setBusqueda('');
    setError(null);
  }

  function eliminarAlumno(id: string) {
    setSeleccionados((prev) => prev.filter((alumnoId) => alumnoId !== id));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (seleccionados.length === 0) {
      setError('Selecciona al menos un alumno.');
      return;
    }

    onSubmit(seleccionados);
  }


  return (
      <>
      <article
        className="modal show d-block"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="agregar-alumnos-title"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      >
        <article className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <article className="modal-content border-0 shadow">

            <article
              className="modal-header text-white"
              style={{
                background: 'linear-gradient(135deg, var(--ar-profundo), var(--ar-azul))',
                borderBottom: 'none',
              }}
            >
              <article>
                <h5 className="modal-title fw-bold" id="agregar-alumnos-title">
                  Agregar alumnos al grupo
                </h5>
                <p className="small mb-0" style={{ color: 'var(--ar-neblina)' }}>
                  Busca y selecciona los alumnos que deseas incorporar.
                </p>
              </article>

            </article>

            <form onSubmit={handleSubmit}>
              <article className="modal-body">
                <article className="d-flex align-items-end gap-2">
                  <article className="flex-grow-1">
                    <label htmlFor="buscar-alumno" className="form-label fw-semibold">
                      Buscar alumnos
                    </label>

                    <input
                      id="buscar-alumno"
                      type="text"
                      className="form-control"
                      placeholder="Buscar por nombre, apellidos o correo..."
                      value={busqueda}
                      onChange={(event) => setBusqueda(event.target.value)}
                      autoComplete="off"
                    />
                  </article>

                  <button
                    type="button"
                    className="btn btn-primary flex-shrink-0"
                    onClick={() => setMostrarQR(true)}
                  >
                    <i className="bi bi-qr-code me-2"></i>
                    Generar QR
                  </button>
                </article>

                {(busqueda.trim() !== '' || alumnosVisibles.length > 0)&& (
                  <article
                    className="list-group mt-2 border rounded overflow-auto"
                    style={{
                      maxHeight: '220px',
                      scrollbarWidth:'none',
                      msOverflowStyle: 'none',
                    }}
                  >
                    {alumnosVisibles.length > 0 ? (
                      alumnosVisibles.map((alumno) => (
                        <button
                          key={alumno.id}
                          type="button"
                          className="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2"
                          onClick={() => agregarAlumno(alumno.id)}
                        >
                          <strong>{nombreCompleto(alumno)}</strong>
                          <small className="text-secondary">{alumno.email}</small>
                        </button>
                      ))
                    ) : (
                      <p className="text-secondary p-3 mb-0">
                        No se encontraron alumnos disponibles.
                      </p>
                    )}
                  </article>
                )}

                <hr />

                <h6 className="fw-bold mb-3">
                  Alumnos seleccionados ({alumnosElegidos.length})
                </h6>

                {alumnosElegidos.length > 0 ? (
                  <article className="d-flex flex-wrap gap-2">
                    {alumnosElegidos.map((alumno) => (
                      <span
                        key={alumno.id}
                        className="badge text-bg-primary d-flex align-items-center gap-2 p-2"
                      >
                        {nombreCompleto(alumno)}

                        <button
                          type="button"
                          className="btn-close btn-close-white"
                          style={{ fontSize: '0.6rem' }}
                          onClick={() => eliminarAlumno(alumno.id)}
                          aria-label={`Quitar a ${nombreCompleto(alumno)}`}
                        />
                      </span>
                    ))}
                  </article>
                ) : (
                  <p className="text-secondary mb-0">
                    Aún no has seleccionado alumnos.
                  </p>
                )}

                {error && (
                  <article className="alert alert-danger mt-3 mb-0" role="alert">
                    {error}
                  </article>
                )}

              </article>

              <article className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={onCancel}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={seleccionados.length === 0}
                >
                  Agregar alumnos
                </button>
              </article>
            </form>

          </article>
        </article>

        {mostrarQR && (
          <article
            className="modal show d-block"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-invitacion-title"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
          >
            <article className="modal-dialog modal-dialog-centered">
              <article className="modal-content border-0 shadow">

                <article className="modal-header">
                  <h5 className="modal-title fw-bold" id="qr-invitacion-title">
                    Invitación al grupo
                  </h5>
                </article>

                <article className="modal-body text-center p-4">
                  <p className="text-secondary">
                    Comparte este código QR con tus alumnos.
                  </p>

                  <article className="d-flex justify-content-center my-4">
                    <QRCodeSVG
                      value={enlaceInvitacion}
                      size={220}
                      level="H"
                      includeMargin
                    />
                  </article>

                  <p className="fw-semibold mb-1">
                    Escanea para unirte al grupo
                  </p>

                  <small className="text-secondary">
                    Clave del grupo: {grupoClave}
                  </small>
                </article>

                <article className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setMostrarQR(false)}
                  >
                    Cerrar
                  </button>
                </article>

              </article>
            </article>
          </article>
        )}
      </article>
    </>
  );
}