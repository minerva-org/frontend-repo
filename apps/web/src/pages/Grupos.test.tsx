// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Grupos from './Grupos';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  fetchMisGrupos: vi.fn(),
  navigate: vi.fn(),
  auth: {} as Record<string, unknown>,
}));

vi.mock('../services/ApiClient', () => ({
  apiClient: { get: mocks.get, post: mocks.post, patch: mocks.patch },
}));
vi.mock('../services/grupoService', () => ({ fetchMisGrupos: mocks.fetchMisGrupos }));
vi.mock('../context/AuthContext.tsx', () => ({ useAuth: () => mocks.auth }));
vi.mock('../context/SidebarContext.tsx', () => ({ useSidebar: () => ({ toggleSidebar: vi.fn() }) }));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => mocks.navigate,
}));
vi.mock('../components/common/SidebarToggleIcon.tsx', () => ({ default: () => null }));
vi.mock('../components/grupos/GroupActionsMenu.tsx', () => ({
  default: (props: {
    group: { id: string };
    onView: (id: string) => void;
    onEdit?: (group: { id: string }) => void;
    onArchive?: (group: { id: string }) => void;
    onReactivate?: (id: string) => void;
  }) => (
    <div>
      <button onClick={() => props.onView(props.group.id)}>ver-{props.group.id}</button>
      {props.onEdit && <button onClick={() => props.onEdit!(props.group)}>editar-{props.group.id}</button>}
      {props.onArchive && <button onClick={() => props.onArchive!(props.group)}>archivar-{props.group.id}</button>}
      {props.onReactivate && <button onClick={() => props.onReactivate!(props.group.id)}>reactivar-{props.group.id}</button>}
    </div>
  ),
}));
vi.mock('../components/modals/ModalGrupos.tsx', () => ({
  default: (props: {
    onClose: () => void;
    onSubmit: (data: unknown) => Promise<unknown>;
    groupToEdit?: { id: string } | null;
  }) => (
    <div>
      {props.groupToEdit && <span>modo-edicion-{props.groupToEdit.id}</span>}
      <button onClick={() => props.onSubmit({ claveGrupo: 'K1', materia: 'Física', materiaId: 'm1', docenteId: 'd1' }).then(props.onClose).catch(() => {})}>
        enviar-modal
      </button>
      <button onClick={props.onClose}>cerrar-modal</button>
    </div>
  ),
}));

const grupo = (over: Record<string, unknown>) => ({
  id: 'g1',
  nombre: 'Matemáticas',
  claveGrupo: 'MATE-1',
  activo: true,
  docenteId: 'd1',
  docenteNombre: 'Ana Pérez',
  docenteEmail: 'ana@x.com',
  alumnosIds: ['a1', 'a2'],
  periodoDescripcion: '2026-B',
  periodoCurso: '',
  ...over,
});

let grupos: ReturnType<typeof grupo>[];

function renderPage(props: { soloMisGrupos?: boolean } = {}, url = '/grupos') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Grupos {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  grupos = [
    grupo({}),
    grupo({ id: 'g2', nombre: 'Historia', claveGrupo: 'HIST-1', docenteId: 'd2', docenteNombre: '', docenteEmail: '', alumnosIds: undefined }),
    grupo({ id: 'g3', nombre: 'Química', claveGrupo: 'QUIM-1', activo: false }),
  ];
  mocks.auth = {
    role: 'directorGeneral',
    email: 'dir@x.com',
    user: { id: 'u1', personaId: 'd1' },
    selectedPlantel: null,
  };
  mocks.get.mockImplementation(async (url: string) =>
    url === '/api/config/periodo-actual' ? { data: { descripcion: 'AGO-DIC 2026' } } : { data: grupos },
  );
  mocks.fetchMisGrupos.mockImplementation(async () => ({ data: grupos }));
  mocks.patch.mockResolvedValue({});
  mocks.post.mockResolvedValue({ data: {} });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('Grupos', () => {
  it('lista los grupos activos con docente por defecto y conteo de alumnos', async () => {
    renderPage();
    expect(screen.getByText('Cargando grupos...')).toBeTruthy();
    expect(await screen.findByText('Matemáticas')).toBeTruthy();
    expect(screen.getByText('Historia')).toBeTruthy();
    expect(screen.getByText('Pendiente por asignar')).toBeTruthy();
    expect(screen.queryByText('Química')).toBeNull();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('muestra el ciclo activo y su fallback en error', async () => {
    renderPage();
    expect(await screen.findByText('Ciclo Activo: AGO-DIC 2026')).toBeTruthy();
    cleanup();
    mocks.get.mockImplementation(async (url: string) => {
      if (url === '/api/config/periodo-actual') throw new Error('x');
      return { data: grupos };
    });
    renderPage();
    expect(await screen.findByText('Ciclo Activo: No disponible')).toBeTruthy();
  });

  it('filtra por plantel de la URL o del contexto', async () => {
    renderPage({}, '/grupos?plantelId=7');
    await screen.findByText('Matemáticas');
    expect(mocks.get).toHaveBeenCalledWith('/api/grupos', { params: { plantelId: 7 } });
    cleanup();
    mocks.get.mockClear();
    mocks.auth.selectedPlantel = { id: 3 };
    renderPage();
    await screen.findByText('Matemáticas');
    expect(mocks.get).toHaveBeenCalledWith('/api/grupos', { params: { plantelId: 3 } });
  });

  it('busca por texto y muestra el mensaje de vacío', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    const input = screen.getByPlaceholderText(/Buscar por nombre/);
    fireEvent.change(input, { target: { value: 'hist' } });
    expect(screen.queryByText('Matemáticas')).toBeNull();
    expect(screen.getByText('Historia')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.getByText('No se encontraron grupos activos.')).toBeTruthy();
  });

  it('en Mis grupos usa fetchMisGrupos y solo muestra los del docente', async () => {
    mocks.auth = { role: 'docente', email: 'ana@x.com', user: { id: 'u1', personaId: 'd1' }, selectedPlantel: null };
    renderPage({ soloMisGrupos: true });
    expect(await screen.findByText('Matemáticas')).toBeTruthy();
    expect(screen.queryByText('Historia')).toBeNull();
    expect(mocks.fetchMisGrupos).toHaveBeenCalled();
    expect(screen.queryByText('Nuevo grupo')).toBeNull();
  });

  it('muestra mensaje propio cuando el docente no tiene grupos', async () => {
    mocks.auth = { role: 'docente', email: 'otro@x.com', user: { id: 'u9', personaId: 'z' }, selectedPlantel: null };
    renderPage({ soloMisGrupos: true });
    expect(await screen.findByText('Aún no tienes grupos asignados.')).toBeTruthy();
  });

  it('el alumno solo ve los grupos donde está inscrito y no puede crear', async () => {
    mocks.auth = { role: 'alumno', email: 'al@x.com', user: { id: 'a1' }, selectedPlantel: null };
    renderPage();
    expect(await screen.findByText('Matemáticas')).toBeTruthy();
    expect(screen.queryByText('Historia')).toBeNull();
    expect(screen.queryByText('Nuevo grupo')).toBeNull();
  });

  it('navega al detalle del grupo', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('ver-g1'));
    expect(mocks.navigate).toHaveBeenCalledWith('/grupos/g1');
  });

  it('archiva un grupo tras confirmar y muestra el toast de éxito', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('archivar-g1'));
    expect(screen.getByText(/¿Deseas archivar el grupo/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Archivar' }));
    expect(await screen.findByText('Grupo Archivado Exitosamente')).toBeTruthy();
    expect(mocks.patch).toHaveBeenCalledWith('/api/grupos/g1', { activo: false });
    expect(screen.queryByText(/¿Deseas archivar el grupo/)).toBeNull();
  });

  it('cancelar el archivado no llama al API', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('archivar-g1'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText(/¿Deseas archivar el grupo/)).toBeNull();
    expect(mocks.patch).not.toHaveBeenCalled();
  });

  it('muestra toast de error si falla el archivado', async () => {
    mocks.patch.mockRejectedValue(new Error('boom'));
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('archivar-g1'));
    fireEvent.click(screen.getByRole('button', { name: 'Archivar' }));
    expect(await screen.findByText('No se pudo archivar el grupo. Intenta nuevamente.')).toBeTruthy();
    expect(screen.queryByText(/¿Deseas archivar el grupo/)).toBeNull();
  });

  it('lista archivados y reactiva un grupo', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByRole('button', { name: /Archivados \(1\)/ }));
    expect(screen.getByText('Química')).toBeTruthy();
    expect(screen.getByText('Inactivo')).toBeTruthy();
    fireEvent.click(screen.getByText('reactivar-g3'));
    expect(await screen.findByText('Grupo Restaurado Exitosamente')).toBeTruthy();
    expect(mocks.patch).toHaveBeenCalledWith('/api/grupos/g3', { activo: true });
    expect(screen.queryByText('Archivados', { selector: 'h2' })).toBeNull();
  });

  it('muestra mensaje cuando no hay archivados', async () => {
    grupos = [grupo({})];
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByRole('button', { name: /Archivados \(0\)/ }));
    expect(screen.getByText('No hay grupos archivados.')).toBeTruthy();
  });

  it('edita un grupo: envía clave y docente y muestra el toast', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('editar-g1'));
    expect(screen.getByText('modo-edicion-g1')).toBeTruthy();
    fireEvent.click(screen.getByText('enviar-modal'));
    expect(await screen.findByText('Grupo Actualizado Exitosamente')).toBeTruthy();
    expect(mocks.patch).toHaveBeenCalledWith('/api/grupos/g1', { claveGrupo: 'K1', docenteId: 'd1' });
    await waitFor(() => expect(screen.queryByText('modo-edicion-g1')).toBeNull());
  });

  it('crea un grupo con el payload esperado y confirma', async () => {
    renderPage({}, '/grupos?plantelId=7');
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('Nuevo grupo'));
    fireEvent.click(screen.getByText('enviar-modal'));
    expect(await screen.findByText('Grupo creado')).toBeTruthy();
    expect(mocks.post).toHaveBeenCalledWith(
      '/api/grupos',
      expect.objectContaining({
        claveGrupo: 'K1',
        nombre: 'Física',
        activo: true,
        docenteId: 'd1',
        plantelId: 7,
        materiaId: 'm1',
        alumnosIds: [],
      }),
    );
    expect(screen.queryByText('enviar-modal')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(screen.queryByText('Grupo creado')).toBeNull();
  });

  it('muestra el modal de error si falla la creación', async () => {
    mocks.post.mockRejectedValue({ response: { data: 'bad' } });
    renderPage({}, '/grupos?plantelId=7');
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('Nuevo grupo'));
    fireEvent.click(screen.getByText('enviar-modal'));
    expect(await screen.findByText('No se pudo crear el grupo')).toBeTruthy();
  });

  it('marca error al crear sin plantel seleccionado', async () => {
    renderPage();
    await screen.findByText('Matemáticas');
    fireEvent.click(screen.getByText('Nuevo grupo'));
    fireEvent.click(screen.getByText('enviar-modal'));
    expect(await screen.findByText('No se pudo crear el grupo')).toBeTruthy();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it('muestra lista vacía si falla la carga', async () => {
    mocks.get.mockImplementation(async (url: string) => {
      if (url === '/api/config/periodo-actual') return { data: { descripcion: 'x' } };
      throw new Error('fail');
    });
    renderPage();
    await waitFor(() => expect(screen.queryByText('Cargando grupos...')).toBeNull());
    expect(screen.getByText('No se encontraron grupos activos.')).toBeTruthy();
  });
});
