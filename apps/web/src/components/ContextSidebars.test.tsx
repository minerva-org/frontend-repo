// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import ContextSidebars from './ContextSidebars';

const setSelectedPlantel = vi.fn();
let selectedPlantel: { id: number; nombre: string } | null = null;

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    role: 'directorGeneral',
    email: 'dg@test',
    user: null,
    selectedPlantel,
    setSelectedPlantel,
  }),
}));

vi.mock('../services/ApiClient', () => ({
  apiClient: {
    get: vi.fn().mockResolvedValue({
      data: [
        { id: 1, nombre: 'Plantel Norte', activo: true },
        { id: 2, nombre: 'Plantel Sur', activo: true },
      ],
    }),
  },
}));

/** Simula un clic en el menú izquierdo hacia una sección general. */
function IrA({ to }: { to: string }) {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate(to)}>ir {to}</button>;
}

function renderSidebar(ruta = '/inicio') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <ContextSidebars />
      <IrA to="/planteles" />
    </MemoryRouter>,
  );
}

const estaMarcado = (boton: HTMLElement) => boton.classList.contains('is-current');

beforeEach(() => {
  selectedPlantel = null;
  setSelectedPlantel.mockClear();
});
afterEach(cleanup);

describe('ContextSidebars (director general)', () => {
  it('despliega las opciones bajo el plantel en lugar de abrir otro sidebar', async () => {
    renderSidebar();
    const norte = await screen.findByRole('button', { name: /Plantel Norte/ });
    expect(norte.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(norte);

    expect(norte.getAttribute('aria-expanded')).toBe('true');
    const submenu = screen.getByRole('navigation', { name: 'Opciones de Plantel Norte' });
    expect(norte.nextElementSibling).toBe(submenu);
    expect(document.querySelectorAll('.context-sidebar')).toHaveLength(1);
    const grupos = screen.getByRole('link', { name: /Grupos/ });
    expect(grupos.getAttribute('href')).toBe('/catalogo-grupos?plantelId=1');

    fireEvent.click(grupos);
    expect(setSelectedPlantel).toHaveBeenCalledWith({ id: 1, nombre: 'Plantel Norte' });
    // Ya en el detalle del plantel: desplegado y marcado.
    expect(screen.getByRole('button', { name: /Plantel Norte/ }).getAttribute('aria-expanded')).toBe('true');
    expect(estaMarcado(screen.getByRole('button', { name: /Plantel Norte/ }))).toBe(true);
  });

  it('abre un plantel a la vez y se pliega al volver a tocarlo', async () => {
    renderSidebar();
    const norte = await screen.findByRole('button', { name: /Plantel Norte/ });
    const sur = screen.getByRole('button', { name: /Plantel Sur/ });

    fireEvent.click(norte);
    fireEvent.click(sur);
    expect(norte.getAttribute('aria-expanded')).toBe('false');
    expect(sur.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(sur);
    expect(sur.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.context-sidebar-submenu')).toBeNull();
  });

  it('marca y despliega el plantel cuyo detalle está en la ruta', async () => {
    renderSidebar('/catalogo-docentes?plantelId=2');
    const sur = await screen.findByRole('button', { name: /Plantel Sur/ });
    expect(sur.getAttribute('aria-expanded')).toBe('true');
    expect(estaMarcado(sur)).toBe(true);
    expect(screen.getByRole('link', { name: /Docentes/ }).classList.contains('active')).toBe(true);
  });

  it('quita la marca y pliega al ir a una sección general aunque haya plantel en uso', async () => {
    selectedPlantel = { id: 2, nombre: 'Plantel Sur' };
    renderSidebar('/catalogo-grupos?plantelId=2');
    const sur = await screen.findByRole('button', { name: /Plantel Sur/ });
    expect(estaMarcado(sur)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'ir /planteles' }));

    expect(estaMarcado(screen.getByRole('button', { name: /Plantel Sur/ }))).toBe(false);
    expect(screen.getByRole('button', { name: /Plantel Sur/ }).getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.context-sidebar .is-current')).toBeNull();
  });
});
