import { useEffect, useState, type SubmitEvent } from 'react';
import { apiClient } from '../../services/ApiClient';
import AutocompleteInput from '.././AutoCompleteInput.tsx';
import {
  fetchPersonaActual,
  fetchPersonasPaginadas,
} from '../../services/personaService';
import type { PersonaRecord } from '../../types/PersonaTypes';
import { useAuth } from '../../context/AuthContext.tsx';
import type { GrupoListado, NewGroupData } from '../../types/GrupoTypes.ts';
import '../../styles/ModalGrupos.css';

interface CreateGroupModalProps {
  onClose: () => void;
  onSubmit: (data: NewGroupData) => Promise<void> | void;
  groupToEdit?: GrupoListado | null;
}

interface MateriaBackend {
  id: string;
  nombre: string;
}

export default function CreateGroupModal({
  onClose,
  onSubmit,
  groupToEdit = null,
}: CreateGroupModalProps) {
  const isEditing = groupToEdit != null;
  const { selectedPlantel } = useAuth();
  const [materia, setMateria] = useState<string[]>(groupToEdit ? [groupToEdit.nombre] : []);
  const [claveGrupo, setClaveGrupo] = useState(groupToEdit?.claveGrupo ?? '');
  const [materiasBD, setMateriasBD] = useState<MateriaBackend[]>([]);
  const [creatorPlantelId, setCreatorPlantelId] = useState<number | null>(null);
  const [docentes, setDocentes] = useState<PersonaRecord[]>([]);
  const [docenteId, setDocenteId] = useState(groupToEdit?.docenteId ?? ''); 
  const [error, setError] = useState('');
  const [periodoActual, setPeriodoActual] = useState('Cargando periodo...')

  useEffect(() => {
    async function loadCreator() {
      try {
        const personaResponse = await fetchPersonaActual();
        const plantelId =
          selectedPlantel?.id ??
          personaResponse.data?.plantelId ??
          null;

        setCreatorPlantelId(plantelId);

        if (plantelId == null) {
          setDocentes([]);
          return;
        }

        const docentesResponse = await fetchPersonasPaginadas(
          plantelId,
          ['DOCENTE', 'COORDINADOR'],
          0,
          100,
          true,
        );

        setDocentes(docentesResponse.data.content);
      } catch {
        setCreatorPlantelId(null);
        setDocentes([]);
        setError('No se pudieron cargar los docentes');
      }
    }

    void loadCreator();
  }, [selectedPlantel?.id],);



  useEffect(() => {
    async function loadMaterias() {
      try {
        const response = await apiClient.get<MateriaBackend[]>(
          '/api/materias',
        );

        setMateriasBD(response.data ?? []);
      } catch {
        setMateriasBD([]);
        setError('No se pudieron cargar las materias.');
      }
    }

    void loadMaterias();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadPeriodoActual() {
      try {
        const response = await apiClient.get<{ descripcion: string }>(
          '/api/config/periodo-actual',
        );

        if (active) {
          setPeriodoActual(response.data?.descripcion || 'Sin periodo activo');
        }
      } catch {
        if (active) {
          setPeriodoActual('No disponible');
        }
      }
    }

    void loadPeriodoActual();

    return () => {
      active = false;
    };
  }, []);


  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!materia[0] || !claveGrupo.trim()) {
      setError('Captura materia y clave del grupo');
      return;
    }

    const materiaSeleccionada = isEditing
      ? { id: groupToEdit.materiaId ?? '' }
      : materiasBD.find((item) => item.nombre === materia[0]);

    if (!materiaSeleccionada) {
      setError('Selecciona una materia válida.');
      return;
    }

    if (!creatorPlantelId) {
      setError('No se pudo determinar el plantel del creador del grupo.');
      return;
    }

    if (!docenteId) {
      setError('Selecciona un docente para el grupo.');
      return;
    }



    const docenteSeleccionado = docentes.find(
      (docente) => docente.id === docenteId,
    );

    if (!docenteSeleccionado){
      setError('El docente seleccionado no es válido.')
      return;
    }

    const payload: NewGroupData = {
      grupo: materia[0],
      claveGrupo: claveGrupo.trim(),
      docente: `${docenteSeleccionado.nombre} ${docenteSeleccionado.apellidoPaterno}`,
      docenteId,
      materia: materia[0],
      materiaId: materiaSeleccionada.id,
      alumnosIds: [],
      numeroEstudiantes: [],
      plantelId: creatorPlantelId,
    };


    void Promise.resolve(onSubmit(payload))
      .then(onClose)
      .catch((err) => {
        console.error('Error guardando grupo:', err);
        setError(isEditing ? 'No se pudo guardar el grupo.' : 'No se pudo crear el grupo.');
      });
  }

  return (
    <article className="create-group-overlay">
      <article className="create-group-modal">
        <article className="create-group-header">
          <h2 className="create-group-title">{isEditing ? 'Editar grupo' : 'Nuevo grupo'}</h2>
        </article>

        <form onSubmit={handleSubmit} className="create-group-form" noValidate>
          {isEditing ? (
            <label className="create-group-field">
              <span className="create-group-label">Materia</span>
              <input
                className="create-group-input"
                value={groupToEdit.nombre}
                readOnly
                disabled
                style={{ cursor: 'not-allowed' }}
              />
            </label>
          ) : (
            <AutocompleteInput
              label="Materia"
              placeholder="Buscar materia..."
              options={materiasBD.map((item) => item.nombre)}
              selected={materia}
              onChange={setMateria}
            />
          )}
          <label className="create-group-field">
            <span className="create-group-label">Clave del grupo</span>
            <input
              className="create-group-input"
              value={claveGrupo}
              onChange={(event) => setClaveGrupo(event.target.value)}
              placeholder="Ejemplo: MAT-1A"
            />
          </label>

          <label className="create-group-field">
            <span className="create-group-label">Periodo académico</span>
            <input
              className="create-group-input"
              value={periodoActual}
              readOnly
              disabled
              style={{cursor:'not-allowed'}}
            />
            <small className='text-secondary'>El grupo se asigna automáticamente al periodo activo.</small>
          </label>

            <label className="create-group-field">
            <span className="create-group-label">Docente asignado</span>
            <select
              className="create-group-input"
              value={docenteId}
              onChange={(event) => setDocenteId(event.target.value)}
              required
            >
              <option value="">Selecciona un docente</option>

              {docentes.map((docente) => (
                <option key={docente.id} value={docente.id}>
                  {docente.nombre} {docente.apellidoPaterno}{' '}
                  {docente.apellidoMaterno ?? ''}
                </option>
              ))}
            </select>

            {docentes.length === 0 && (
              <small>No hay docentes activos disponibles en este plantel.</small>
            )}
          </label>

          {error && <p className="create-group-error">{error}</p>}

          <article className="create-group-actions">
            <button
              type="button"
              className="create-group-cancel"
              onClick={onClose}
            >
              Cancelar
            </button>

            <button type="submit" className="create-group-submit">
              {isEditing ? 'Guardar' : 'Crear'}
            </button>
          </article>
        </form>
      </article>
    </article>
  );
}