import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ToastData } from '../components/common/Toast';
import { useAuth } from '../context/AuthContext.tsx';
import { apiClient } from '../services/ApiClient';
import { fetchMisGrupos } from '../services/grupoService';
import type { GrupoBackend, GrupoListado, NewGroupData } from '../types/GrupoTypes.ts';

const ROLES_CON_ACCESO_TOTAL = ['directorgeneral', 'directorplantel', 'admin', 'dev'];

function coincideConBusqueda(group: GrupoListado, query: string) {
  if (!query) return true;
  return [group.nombre, group.claveGrupo, group.periodoDescripcion, group.periodoCurso, group.docenteNombre, group.docenteId]
    .join(' ')
    .toLowerCase()
    .includes(query);
}

function useCicloActivo() {
  const [cicloActivo, setCicloActivo] = useState('Cargando ciclo...');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await apiClient.get<{ descripcion: string }>('/api/config/periodo-actual');
        if (active) setCicloActivo(response.data?.descripcion || 'Sin ciclo activo');
      } catch {
        if (active) setCicloActivo('No disponible');
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  return cicloActivo;
}

function useListado(soloMisGrupos: boolean, plantelId: number | null) {
  const [groups, setGroups] = useState<GrupoListado[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await (
        soloMisGrupos
          ? fetchMisGrupos()
          : plantelId != null
            ? apiClient.get<GrupoBackend[]>('/api/grupos', { params: { plantelId } })
            : apiClient.get<GrupoBackend[]>('/api/grupos')
      );

      setGroups(
        (response.data ?? []).map((grupo) => ({
          ...grupo,
          docenteNombre: grupo.docenteNombre?.trim() || 'Pendiente por asignar',
          docenteEmail: grupo.docenteEmail?.trim() || '',
          alumnosCount: (grupo.alumnosIds ?? []).length,
        })),
      );
      setFetchError(null);
    } catch {
      setGroups([]);
      setFetchError('');
    } finally {
      setLoading(false);
    }
  }, [soloMisGrupos, plantelId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { groups, loading, fetchError, reload };
}

export function useGrupo(soloMisGrupos: boolean) {
  const [searchParams] = useSearchParams();
  const { role, email, user, selectedPlantel } = useAuth();

  const urlPlantelId = Number(searchParams.get('plantelId')) || null;
  const activePlantelId = urlPlantelId ?? selectedPlantel?.id ?? null;

  const cicloActivo = useCicloActivo();
  const { groups, loading, fetchError, reload } = useListado(soloMisGrupos, activePlantelId);

  const [showArchived, setShowArchived] = useState(false);

  // Filtrado y búsqueda
  const [search, setSearch] = useState('');
  const normalizedRole = String(role ?? '').toLowerCase();

  const relatedGroups = useMemo(
    () =>
      groups.filter((group) => {
        if (normalizedRole === 'alumno') {
          return Boolean(user?.id && group.alumnosIds?.includes(user.id));
        }
        if (ROLES_CON_ACCESO_TOTAL.includes(normalizedRole)) return true;
        if (!soloMisGrupos) return true;

        const personaId = user?.personaId ?? user?.id ?? '';
        return (
          (Boolean(personaId) && group.docenteId === personaId) ||
          (Boolean(email) && (group.docenteEmail ?? '').toLowerCase() === (email ?? '').toLowerCase())
        );
      }),
    [groups, normalizedRole, user, email, soloMisGrupos],
  );

  const query = search.trim().toLowerCase();
  const filtered = useMemo(
    () => relatedGroups.filter((g) => g.activo !== false && coincideConBusqueda(g, query)),
    [relatedGroups, query],
  );
  const filteredArchived = useMemo(
    () => relatedGroups.filter((g) => g.activo === false && coincideConBusqueda(g, query)),
    [relatedGroups, query],
  );

  // Archivar / restaurar
  const [pendingArchiveGroup, setPendingArchiveGroup] = useState<GrupoListado | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const cerrarToast = useCallback(() => setToast(null), []);

  function openArchiveModal(group: GrupoListado) {
    setPendingArchiveGroup(group);
  }

  async function cambiarEstadoGrupo(groupId: string, activo: boolean) {
    try {
      await apiClient.patch(`/api/grupos/${groupId}`, { activo });
      await reload();
      if (activo) setShowArchived(false);
      setToast({
        mensaje: activo ? 'Grupo Restaurado Exitosamente' : 'Grupo Archivado Exitosamente',
        tipo: 'exito',
      });
    } catch (error) {
      console.error('Error al actualizar el estado del grupo:', error);
      setToast({
        mensaje: activo
          ? 'No se pudo restaurar el grupo. Intenta nuevamente.'
          : 'No se pudo archivar el grupo. Intenta nuevamente.',
        tipo: 'error',
      });
    } finally {
      setPendingArchiveGroup(null);
    }
  }

  // Editar grupo
  const [groupToEdit, setGroupToEdit] = useState<GrupoListado | null>(null);

  async function handleEditGroup(data: NewGroupData) {
    if (!groupToEdit) return;

    try {
      await apiClient.patch(`/api/grupos/${groupToEdit.id}`, {
        claveGrupo: data.claveGrupo,
        docenteId: data.docenteId,
      });
      await reload();
      setGroupToEdit(null);
      setToast({ mensaje: 'Grupo Actualizado Exitosamente', tipo: 'exito' });
    } catch (error) {
      console.error('Error al editar el grupo:', error);
      throw error;
    }
  }

  // Crear grupo
  const [showModal, setShowModal] = useState(false);
  const [createdGroupName, setCreatedGroupName] = useState<string | null>(null);
  const [createGroupError, setCreateGroupError] = useState(false);

  function cerrarConfirmacion() {
    setCreatedGroupName(null);
    setCreateGroupError(false);
  }

  async function handleCreateGroup(data: NewGroupData) {
    setCreateGroupError(false);
    setCreatedGroupName(null);

    const plantelId = data.plantelId ?? activePlantelId;

    if (plantelId == null) {
      setCreateGroupError(true);
      setCreatedGroupName(data.materia);
      throw new Error('No hay un plantel seleccionado.');
    }

    const payload = {
      id: crypto.randomUUID(),
      claveGrupo: data.claveGrupo,
      nombre: data.materia,
      activo: true,
      docenteId: data.docenteId ?? null,
      plantelId,
      materiaId: data.materiaId,
      alumnosIds: data.alumnosIds ?? [],
    };

    try {
      const response = await apiClient.post('/api/grupos', payload);
      await reload();
      setShowModal(false);
      setCreatedGroupName(data.materia);
      setCreateGroupError(false);
      return response.data;
    } catch (error: any) {
      console.error('Response data:', error?.response?.data);
      setShowModal(false);
      setCreateGroupError(true);
      setCreatedGroupName(data.materia);
      throw error;
    }
  }

  return {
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
    pendingArchiveGroup,
    setPendingArchiveGroup,
    openArchiveModal,
    cambiarEstadoGrupo,
    groupToEdit,
    setGroupToEdit,
    handleEditGroup,
    toast,
    cerrarToast,
    showModal,
    setShowModal,
    createdGroupName,
    createGroupError,
    cerrarConfirmacion,
    handleCreateGroup,
  };
}
