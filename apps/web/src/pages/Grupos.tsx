import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useSidebar } from '../context/SidebarContext.tsx';
import SidebarToggleIcon from '../components/common/SidebarToggleIcon.tsx';
import CreateGroupModal from '../components/modals/ModalGrupos.tsx';
import GroupActionsMenu from '../components/grupos/GroupActionsMenu.tsx';
import Toast from '../components/common/Toast';
import { useGrupo } from '../hooks/useGrupo';
import '../styles/Grupos.css';

interface GruposProps {
  soloMisGrupos?: boolean;
}

export default function Grupos({ soloMisGrupos = false }: GruposProps) {
  const navigate = useNavigate();
  const { toggleSidebar } = useSidebar();
  const {
    cicloActivo,
    loading,
    fetchError,
    normalizedRole,
    search,
    setSearch,
    filtered,
    filteredArchived,
    showArchived,
    setShowArchived,
    groupToEdit,
    setGroupToEdit,
    handleEditGroup,
    pendingArchiveGroup,
    setPendingArchiveGroup,
    openArchiveModal,
    cambiarEstadoGrupo,
    toast,
    cerrarToast,
    showModal,
    setShowModal,
    createdGroupName,
    createGroupError,
    cerrarConfirmacion,
    handleCreateGroup,
  } = useGrupo(soloMisGrupos);

  const puedeCrearGrupo =
  !soloMisGrupos &&
  normalizedRole !== 'alumno' &&
  normalizedRole !== 'docente';

  const soloLectura =
  soloMisGrupos ||
  normalizedRole === 'docente' ||
  normalizedRole === 'alumno';

  return (
    <article className="groups-screen">
      <header className="groups-topbar">
        <article className="groups-topbar-left">
          <button className="groups-icon-btn-plain" onClick={toggleSidebar} title="Mostrar u ocultar menú" aria-label="Mostrar u ocultar menú">
            <SidebarToggleIcon className="groups-icon-button" />
          </button>
          <span className="groups-topbar-title">Grupos</span>
        </article>
      </header>

      <main className="groups-content">
        <article className="groups-header">
          <article>
            <h1 className="groups-title">Listado de grupos</h1>
            <p className="groups-subtitle">Ciclo Activo: {cicloActivo}</p>
          </article>
     </article>

        <article className="d-flex align-items-center gap-2 mb-3 flex-wrap">

          <article className="input-group flex-grow-1" style={{ maxWidth: '765px',minWidth: '200px' }}>
            <span className="input-group-text">
              <i className="bi bi-search"></i>
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por nombre, clave, docente o periodo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </article>

          <button
            type="button"
            className="groups-new-button btn-sm text-nowrap"
            onClick={() => setShowArchived((prev) => !prev)}
          >
            <i className={`bi ${showArchived ? 'bi-archive-fill' : 'bi-archive'} me-1`}></i>
            Archivados ({filteredArchived.length})
          </button>

         {puedeCrearGrupo && (
          <button
            type="button"
            className="groups-new-button btn-sm text-nowrap"
            onClick={() => setShowModal(true)}
          >
            <i className="bi bi-plus-lg me-1"></i>
            Nuevo grupo
          </button>
        )}

        </article>

        {fetchError && <p className="groups-empty">{fetchError}</p>}

        {loading ? (
          <p className="groups-empty">Cargando grupos...</p>
        ) : (
          <>
            {!showArchived &&(
              filtered.length === 0 ? (
              <p className="groups-empty">
                {soloMisGrupos || normalizedRole === 'docente'
                  ? 'Aún no tienes grupos asignados.'
                  : 'No se encontraron grupos activos.'}
              </p>
            ) : (
              <article className="groups-table-wrap">
                <table className="groups-table">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>Clave</th>
                      <th>Periodo</th>
                      <th>Docente</th>
                      <th>Alumnos</th>
                      <th className="groups-th-actions">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((group) => (
                      <tr key={group.id}>
                        <td className="groups-td-nombre" data-label="Nombre">
                          <Link
                            to={`/grupos/${group.id}`}
                            className="groups-nombre-link"
                            title="Ver grupo"
                          >
                            {group.nombre}
                          </Link>
                        </td>
                        <td data-label="Clave">
                          <span className="groups-pill-code">{group.claveGrupo}</span>
                        </td>
                        <td data-label="Periodo">{group.periodoDescripcion} {group.periodoCurso}</td>
                        <td data-label="Docente">{group.docenteNombre}</td>
                        <td data-label="Alumnos">{group.alumnosCount}</td>
                        <td data-label="Acciones">
                          <article className="groups-actions">
                            {soloLectura ? (
                              <button
                                type="button"
                                className="groups-icon-action"
                                onClick={() => navigate(`/grupos/${group.id}`)}
                                title="Ver grupo"
                                aria-label="Ver grupo"
                              >
                                <i className="bi bi-eye"></i>
                              </button>
                            ) : (
                              <GroupActionsMenu
                                group={group}
                                onView={(groupId) => navigate(`/grupos/${groupId}`)}
                                onEdit={setGroupToEdit}
                                onArchive={openArchiveModal}
                              />
                            )}
                          </article>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </article>
            )
            )}

            {showArchived && (
              <article className="groups-archived-section">
                <h2 className="groups-archived-title">Archivados</h2>
                {filteredArchived.length === 0 ? (
                  <p className="groups-empty">No hay grupos archivados.</p>
                ) : (
                  <article className="groups-table-wrap groups-table-wrap-archived">
                    <table className="groups-table">
                      <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Clave</th>
                        <th>Periodo</th>
                        <th>Docente</th>
                        <th>Estado</th>
                        <th className="groups-th-actions">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredArchived.map((group) => (
                        <tr key={group.id} className="groups-row-archived">
                          <td className="groups-td-nombre" data-label="Nombre">
                          <Link
                            to={`/grupos/${group.id}`}
                            className="groups-nombre-link"
                            title="Ver grupo"
                          >
                            {group.nombre}
                          </Link>
                        </td>
                          <td data-label="Clave">
                            <span className="groups-pill-code groups-pill-code-archived">{group.claveGrupo}</span>
                          </td>
                          <td data-label="Periodo">{group.periodoDescripcion} {group.periodoCurso}</td>
                          <td data-label="Docente">{group.docenteNombre}</td>
                          <td data-label="Estado">
                            <span className="groups-status-inactive">Inactivo</span>
                          </td>
                          <td data-label="Acciones">
                            {soloLectura ? (
                              <button
                                type="button"
                                className="groups-icon-action"
                                onClick={() => navigate(`/grupos/${group.id}`)}
                                title="Ver grupo"
                                aria-label="Ver grupo"
                              >
                                <i className="bi bi-eye"></i>
                              </button>
                            ) : (
                              <GroupActionsMenu
                                group={group}
                                onView={(groupId) => navigate(`/grupos/${groupId}`)}
                                onReactivate={(groupId) => void cambiarEstadoGrupo(groupId, true)}
                                archived
                              />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
                )}
              </article>
            )}
          </>
        )}
      </main>

      {showModal && puedeCrearGrupo && (
        <CreateGroupModal
          onClose={() => setShowModal(false)}
          onSubmit={handleCreateGroup}
        />
      )}

      {groupToEdit && !soloLectura && !soloMisGrupos &&(
        <CreateGroupModal
          key={groupToEdit.id}
          groupToEdit={groupToEdit}
          onClose={() => setGroupToEdit(null)}
          onSubmit={handleEditGroup}
        />
      )}

      {pendingArchiveGroup && !soloLectura &&
        createPortal(
          <article       
            className="modal show d-block"
            tabIndex={-1}
            role="presentation"
            onClick={() => setPendingArchiveGroup(null)}
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              zIndex: 1055,
            }}
          >
            <article
              className="modal-dialog modal-dialog-centered"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="archive-group-title"
              onClick={(event) => event.stopPropagation()}
            >
              <article className="modal-content border-0 shadow rounded-4 overflow-hidden">
                <header
                  className="modal-header text-white"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--ar-profundo, #17324d), var(--ar-azul, #287ca5))',
                  }}
                >
                  <article>
                    <h5
                      id="archive-group-title"
                      className="modal-title fw-bold text-white"
                    >
                      Archivar grupo
                    </h5>

                    <p className="mb-0 small text-white opacity-75">
                      Confirmación requerida
                    </p>
                  </article>
                </header>

                <section className="modal-body py-4">
                  <p className="mb-0">
                    ¿Deseas archivar el grupo{' '}
                    <strong>{pendingArchiveGroup.nombre}</strong>?
                  </p>

                  <p className="mt-2 mb-0">
                    Ya no aparecerá en este catálogo, pero podrás seguir entrando
                    a su detalle desde la ruta directa si lo necesitas.
                  </p>
                </section>

                <footer className="modal-footer border-0 pt-0">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setPendingArchiveGroup(null)}
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() =>
                      void cambiarEstadoGrupo(pendingArchiveGroup.id, false)
                    }
                  >
                    <i className="bi bi-archive me-1" />
                    Archivar
                  </button>
                </footer>
              </article>
            </article>
          </article>,
          document.body,
        )}

      {createdGroupName && (
        <article
          className="groups-modal-backdrop"
          role="presentation"
          onClick={cerrarConfirmacion}
        >
          <article
            className={`groups-confirm-modal ${
              createGroupError ? 'groups-confirm-modal-error' : ''
            }`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="created-group-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="groups-confirm-header">
              <article>
                <h3 id="created-group-title" className="groups-confirm-title">
                  {createGroupError ? 'No se pudo crear el grupo' : 'Grupo creado'}
                </h3>
                <p className="groups-confirm-subtitle">
                  {createGroupError
                    ? 'Ocurrió un problema al guardar la información'
                    : 'La operación se realizó correctamente'}
                </p>
              </article>
            </header>
                    
            <section className="groups-confirm-body">
              <p className="groups-confirm-text">
                {createGroupError ? (
                  <>
                  
                    No se pudo crear el grupo <strong>{createdGroupName}</strong>.
                    Revisa los datos e inténtalo nuevamente.
                  </>
                ) : (
                  <>
                    El grupo <strong>{createdGroupName}</strong> fue creado correctamente.
                  </>
                )}
              </p>
            </section>

            <article className="groups-confirm-actions">
              <button
                type="button"
                className={`groups-confirm-button ${
                  createGroupError ? 'groups-confirm-button-error' : ''
                }`}
                onClick={cerrarConfirmacion}
              >
                Aceptar
              </button>
            </article>
          </article>
        </article>
      )}
      <Toast toast={toast} onCerrar={cerrarToast} />
    </article>
  );
}
