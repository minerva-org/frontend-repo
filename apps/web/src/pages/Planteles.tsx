import { useCallback,useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSidebar } from '../context/SidebarContext.tsx';
import SidebarToggleIcon from '../components/common/SidebarToggleIcon.tsx';
import { apiClient } from '../services/ApiClient';
import { fetchInstituciones } from '../services/institucionService';
import { PlantelModal }from '../components/modals/ModalPlantel.tsx'
import '../styles/CatalogoPlanteles.css';
import Toast, {type ToastData} from '../components/common/Toast.tsx'


interface Plantel {
  id: number;
  nombre: string;
  calle: string;
  colonia: string;
  municipio: string;
  estado: string;
  codigoPostal: string;
  institucionId: number;
  activo: boolean;
}

interface PlantelForm {
  nombre: string;
  calle: string;
  colonia: string;
  municipio: string;
  estado: string;
  codigoPostal: string;
  institucionId: number | null;
}

const emptyForm: PlantelForm = {
  nombre: '',
  calle: '',
  colonia: '',
  municipio: '',
  estado: '',
  codigoPostal: '',
  institucionId: null,
};

interface DirectorGeneralInstitucionRef {
  institucionId?: number | null;
  institucion?: { id?: number | null } | null;
  universidadId?: number | null;
}

const FALLBACK_INSTITUCION_ID = 1;

export default function Planteles() {
  const { toggleSidebar } = useSidebar();
  const [planteles, setPlanteles] = useState<Plantel[]>([]);
  const [instituciones, setInstituciones] = useState<{ id: number; nombre: string }[]>([]);
  const [defaultInstitucionId, setDefaultInstitucionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PlantelForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDeactivate, setConfirmDeactivate] = useState<Plantel | null>(null);
  const [confirmActivate, setConfirmActivate] = useState<Plantel | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const cerrarToast = useCallback(() => { setToast(null);}, []);

  async function loadPlanteles() {
    try {
      const response = await apiClient.get<Plantel[]>('/api/planteles');
      setPlanteles(response.data ?? []);
      setFetchError(null);
    } catch {
      setPlanteles([]);
      setFetchError('No se pudieron cargar los planteles. Intenta recargar la página.');
    }
  }

  async function loadInstituciones() {
    try {
      const response = await fetchInstituciones();

      console.log('Respuesta completa:', response);
      console.log('Instituciones recibidas:', response.data);

      const activas = (response.data ?? []).filter(
        (item) => item.id > 0
      );

      console.log('Instituciones para el combobox:', activas);

      setInstituciones(activas);
    } catch (error) {
      console.error('Error al cargar instituciones:', error);
      setInstituciones([]);
    }
  }

  async function loadDirectorGeneralInstitucionId() {
    try {
      const response = await apiClient.get<DirectorGeneralInstitucionRef[]>('/api/personas', {
        params: { rol: 'DIRECTOR_GENERAL' },
      });
      const directorGeneral = (response.data ?? [])[0];

      const resolvedId =
        directorGeneral?.institucionId
        ?? directorGeneral?.institucion?.id
        ?? directorGeneral?.universidadId
        ?? null;

      setDefaultInstitucionId(typeof resolvedId === 'number' ? resolvedId : null);
    } catch {
      setDefaultInstitucionId(null);
    }
  }

  useEffect(() => {
    void loadPlanteles();
    void loadDirectorGeneralInstitucionId();
    void loadInstituciones();
  }, []);

  useEffect(() => {
    if (!defaultInstitucionId) return;
    setForm((prev) => ({
      ...prev,
      institucionId: prev.institucionId ?? defaultInstitucionId,
    }));
  }, [defaultInstitucionId]);


  function openCreateModal() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      institucionId: defaultInstitucionId ?? instituciones[0]?.id ?? FALLBACK_INSTITUCION_ID,
    });
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(plantel: Plantel) {
    setEditingId(plantel.id);
    setForm({
      nombre: plantel.nombre,
      calle: plantel.calle,
      colonia: plantel.colonia,
      municipio: plantel.municipio,
      estado: plantel.estado,
      codigoPostal: plantel.codigoPostal,
      institucionId: plantel.institucionId ?? defaultInstitucionId ?? instituciones[0]?.id ?? null,
    });
    setFormError(null);
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingId(null);
    setFormError(null);
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (
      !form.nombre.trim() ||
      !form.calle.trim() ||
      !form.colonia.trim() ||
      !form.municipio.trim() ||
      !form.estado.trim() ||
      !form.codigoPostal.trim()
    ) {
      setFormError('Completa todos los campos del plantel.');
      return;
    }

    if (!/^[0-9]{5}$/.test(form.codigoPostal.trim())) {
      setFormError('El código postal debe contener exactamente 5 dígitos.');
      return;
    }

    const resolvedInstitucionId =
      form.institucionId ??
      defaultInstitucionId ??
      instituciones[0]?.id ??
      FALLBACK_INSTITUCION_ID;

    if (!resolvedInstitucionId) {
      setFormError('Selecciona una institución.');
      return;
    }

    const payload = {
      nombre: form.nombre.trim(),
      calle: form.calle.trim(),
      colonia: form.colonia.trim(),
      municipio: form.municipio.trim(),
      estado: form.estado.trim(),
      codigoPostal: form.codigoPostal.trim(),
      institucionId: resolvedInstitucionId,
    };

    setLoading(true);

    try {
      if (editingId !== null) {
        const response = await apiClient.patch<Plantel>(
          `/api/planteles/${editingId}`,
          payload,
        );

        setPlanteles((prev) =>
          prev.map((item) =>
            item.id === editingId ? response.data : item,
          ),
        );

        setToast({
          mensaje:'Plantel actualizado correctamente.',
          tipo:'exito'});
      } else {
        const response = await apiClient.post<Plantel>(
          '/api/planteles',
          { ...payload, activo: true },
        );

        setPlanteles((prev) => [response.data, ...prev]);
        setToast({
          mensaje:'Plantel creado correctamente.',
          tipo:'exito'});
      }

      closeModal();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el plantel.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDeactivate(plantel: Plantel) {
    setLoading(true);

    try {
      await apiClient.patch(
        `/api/planteles/${plantel.id}/soft-delete`,
      );

      setPlanteles((prev) =>
        prev.map((item) =>
          item.id === plantel.id
            ? { ...item, activo: false }
            : item,
        ),
      );

      setConfirmDeactivate(null);
      setToast({
        mensaje:'Plantel desactivado correctamente.',
        tipo:'exito'});
    } catch {
      setToast({
        mensaje:'No se pudo desactivar el plantel.',
        tipo:'error'});
    } finally {
      setLoading(false);
    }
  }

  async function handleActivate(plantel: Plantel) {
    setLoading(true);

    try {
      await apiClient.patch(
        `/api/planteles/${plantel.id}`,
        {
          nombre: plantel.nombre,
          calle: plantel.calle,
          colonia: plantel.colonia,
          municipio: plantel.municipio,
          estado: plantel.estado,
          codigoPostal: plantel.codigoPostal,
          institucionId: plantel.institucionId,
          activo: true,
        },
      );

      setPlanteles((prev) =>
        prev.map((item) =>
          item.id === plantel.id
            ? { ...item, activo: true }
            : item,
        ),
      );

      setToast({
        mensaje:'Plantel reactivado correctamente.',
        tipo:'exito'});
        setConfirmActivate(null);
    } catch {
      setToast({
        mensaje:'No se pudo reactivar el plantel.',
        tipo:'error'});
    } finally {
      setLoading(false);
    }
  }

  const filteredPlanteles = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return planteles;

    return planteles.filter((plantel) => {
      const direccion = [plantel.calle, plantel.colonia, plantel.municipio, plantel.estado,plantel.codigoPostal,].join(' ');
      return (
        plantel.nombre.toLowerCase().includes(query) ||
        direccion.toLowerCase().includes(query)
      );
    });
  }, [planteles, search]);

  return (
    <article className="pl-screen">
      <header className="pl-topbar">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Mostrar u ocultar menú"
          className="pl-icon-btn"
        >
          <SidebarToggleIcon />
        </button>
        <span className="pl-topbar-title">Planteles</span>
      </header>

      <article className="pl-body">
        <header className="pl-header">
          <article>
            <h1 className="pl-title">Sedes y Planteles Académicos</h1>
            <p className="pl-subtitle">Gestión de planteles escolares.</p>
          </article>
        </header>

        <article className="pl-toolbar">
          <article className="pl-search-row">
            <i className="bi bi-search pl-search-icon"></i>
            <input
              className="pl-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar plantel por nombre o dirección..."
            />
          </article>
          <button className="pl-new-button" type="button" onClick={openCreateModal}>
            <i className="bi bi-plus-lg"></i> Agregar Plantel
          </button>
        </article>

        <article className="pl-table-wrap">
          {fetchError && <p className="pl-empty" style={{ paddingTop: 0 }}>{fetchError}</p>}

          {filteredPlanteles.length === 0 && !fetchError ? (
            <p className="pl-empty">No hay planteles registrados aún.</p>
          ) : (
            <table className="pl-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Dirección</th>
                  <th>Estado</th>
                  <th className="pl-th-acciones">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlanteles.map((plantel) => (
                  <tr key={plantel.id} className={plantel.activo ? '' : 'pl-row-inactivo'}>
                    <td className="pl-td-nombre">{plantel.nombre}</td>
                    <td className="pl-td-suave">{[plantel.calle, plantel.colonia, plantel.municipio, plantel.estado, plantel.codigoPostal,].filter(Boolean).join(', ')}</td>
                    <td>
                      <span className={`pl-estado ${plantel.activo ? 'pl-estado-activo' : 'pl-estado-inactivo'}`}>
                        {plantel.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="pl-acciones">
                      <button className="pl-btn pl-btn-neutral" type="button" disabled={!plantel.activo ||loading} onClick={() => openEditModal(plantel)}>
                        <i className="bi bi-pencil" /> Editar
                      </button>
                      <button
                        className={`pl-btn ${plantel.activo ? 'pl-btn-danger' : 'pl-btn-success'}`}
                        type="button"
                        disabled={loading}
                        onClick={() => plantel.activo ? setConfirmDeactivate(plantel) : setConfirmActivate(plantel)}
                      >
                        {plantel.activo ? 'Desactivar' :'Reactivar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      </article>

      {isModalOpen && createPortal(
        <PlantelModal
          plantel={editingId !== null ? form : null}
          instituciones={instituciones}
          loading={loading}
          form={form}
          formError={formError}
          onClose={closeModal}
          onSubmit={handleSubmit}
          onChange={setForm}
        />,
        document.body,
      )}

      {confirmDeactivate &&
          createPortal(
            <article className="modal show d-block" tabIndex={-1} role="presentation" onClick={() => setConfirmDeactivate(null)}
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                zIndex: 1055,
              }}
            >
              <article className="modal-dialog modal-dialog-centered" role="alertdialog" aria-modal="true" aria-labelledby="pl-deactivate-title"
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
                        id="pl-deactivate-title"
                        className="modal-title fw-bold text-white"
                      >
                        Confirmar desactivación
                      </h5>

                      <p className="mb-0 small text-white opacity-75">
                        {confirmDeactivate.nombre}
                      </p>
                    </article>
                  </header>

                  <section className="modal-body py-4">
                    <p className="mb-2">
                      ¿Deseas desactivar el plantel{' '}
                      <strong>{confirmDeactivate.nombre}</strong>?
                    </p>

                    <p className="mb-0">
                      No se elimina su historial, solo deja de estar disponible.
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

      {confirmActivate &&
        createPortal(
          <article
            className="modal show d-block"
            tabIndex={-1}
            role="presentation"
            onClick={() => {
              if(!loading) setConfirmActivate(null)}}
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              zIndex: 1055,
            }}
            
          >
            <article
              className="modal-dialog modal-dialog-centered"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="pl-activate-title"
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
                      id="pl-activate-title"
                      className="modal-title fw-bold text-white"
                    >
                      Confirmar reactivación
                    </h5>

                    <p className="mb-0 small text-white opacity-75">
                      {confirmActivate.nombre}
                    </p>
                  </article>
                </header>

                <section className="modal-body py-4">
                  <p className="mb-2">
                    ¿Deseas reactivar el plantel{' '}
                    <strong>{confirmActivate.nombre}</strong>?
                  </p>

                  <p className="mb-0">
                    El plantel volverá a estar disponible en el sistema.
                  </p>
                </section>

                <footer className="modal-footer border-0 pt-0">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {if(!loading) setConfirmActivate (null)}}
                    disabled={loading}
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={loading}
                    onClick={() => {
                      void handleActivate(confirmActivate);
                    }}
                  >
                    {loading ? 'Reactivando...' : 'Reactivar'}
                  </button>
                </footer>
              </article>
            </article>
          </article>,
          document.body,
        )}

      <Toast toast={toast} onCerrar={cerrarToast}/>
    </article>
  );
}
