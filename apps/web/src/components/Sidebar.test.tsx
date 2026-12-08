// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar';
import type { ContextSidebarNavItem, SidebarConfig } from '../types/sidebarTypes';

const setSelectedPlantel = vi.fn();
const closeMobile = vi.fn();
const toggleSidebar = vi.fn();
let collapsed = false;
let anchoMovil = true;

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ email: 'dg@test', logout: vi.fn(), setSelectedPlantel }),
}));

vi.mock('../context/SidebarContext', () => ({
  useSidebar: () => ({ collapsed, toggleSidebar, mobileOpen: true, closeMobile }),
}));

vi.mock('../services/ApiClient', () => ({
  apiClient: {
    get: vi.fn().mockResolvedValue({
      data: [
        { id: 1, nombre: 'Plantel Norte', activo: true },
        { id: 2, nombre: 'Plantel Sur', activo: false },
      ],
    }),
  },
}));

const config: SidebarConfig = {
  roleLabel: 'Director General',
  navGroups: [{ items: [{ to: '/inicio', label: 'Inicio', icon: 'bi-house' }] }],
};

const plantelesItems: ContextSidebarNavItem[] = [
  { to: '/catalogo-grupos?plantelId={plantelId}', label: 'Grupos', icon: 'bi-collection' },
  { to: '/plantel/dashboard?plantelId={plantelId}', label: 'Métricas', icon: 'bi-graph-up' },
];

function renderSidebar(items?: ContextSidebarNavItem[]) {
  return render(
    <MemoryRouter initialEntries={['/inicio']}>
      <Sidebar config={config} plantelesItems={items} plantelesTitle="Detalle Planteles" />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  collapsed = false;
  anchoMovil = true;
  setSelectedPlantel.mockClear();
  closeMobile.mockClear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('640') ? anchoMovil : true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Sidebar: selector de planteles en pantallas angostas', () => {
  it('despliega las opciones del plantel elegido y cierra el menú al navegar', async () => {
    renderSidebar(plantelesItems);
    const seccion = screen.getByRole('region', { name: 'Detalle Planteles' });
    const norte = await within(seccion).findByRole('button', { name: /Plantel Norte/ });
    expect(within(seccion).queryByRole('button', { name: /Plantel Sur/ })).toBeNull();

    fireEvent.click(norte);
    expect(norte.getAttribute('aria-expanded')).toBe('true');
    const opciones = screen.getByRole('navigation', { name: 'Opciones de Plantel Norte' });
    const grupos = within(opciones).getByRole('link', { name: /Grupos/ });
    expect(grupos.getAttribute('href')).toBe('/catalogo-grupos?plantelId=1');

    fireEvent.click(grupos);
    expect(setSelectedPlantel).toHaveBeenCalledWith({ id: 1, nombre: 'Plantel Norte' });
    expect(closeMobile).toHaveBeenCalled();
  });

  it('no aparece con el menú compacto', () => {
    anchoMovil = false;
    collapsed = true;
    renderSidebar(plantelesItems);
    expect(screen.queryByRole('region', { name: 'Detalle Planteles' })).toBeNull();
  });

  it('no aparece en roles sin modo planteles', () => {
    renderSidebar(undefined);
    expect(screen.queryByRole('region', { name: 'Detalle Planteles' })).toBeNull();
  });
});
