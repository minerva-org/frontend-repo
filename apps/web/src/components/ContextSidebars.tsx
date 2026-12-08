import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/ApiClient';
import { fetchPersonaActual } from '../services/personaService';
import { fetchMisGrupos } from '../services/grupoService';
import { contextSidebarConfigByRole } from '../services/sidebarConfig';
import type { GrupoBackend } from '../types/GrupoTypes';
import PlantelesAcordeon from './PlantelesAcordeon';
import '../styles/ContextSidebars.css';

export default function ContextSidebars() {
  const { role, email, user } = useAuth();
  const [gruposActivos, setGruposActivos] = useState<GrupoBackend[]>([]);
  const contextConfig = role ? contextSidebarConfigByRole[role] : undefined;

  useEffect(() => {
    if (contextConfig?.mode !== 'activeGroups') {
      return;
    }

    let active = true;

    async function loadGruposActivos() {
      try {
        let response;

        if (role === 'docente' || role === 'coordinador') {
          response = await fetchMisGrupos();
        } else if (role === 'directorPlantel') {
          const personaResponse = await fetchPersonaActual();
          const plantelId = personaResponse.data?.plantelId ?? null;
          if (plantelId == null) return;

          response = await apiClient.get<GrupoBackend[]>('/api/grupos', {
            params: { plantelId },
          });
        }

        if (!active) return;

        const grupos = response?.data ?? [];
        setGruposActivos(grupos.filter((grupo) => grupo.activo !== false));
      } catch {
        if (active) setGruposActivos([]);
      }
    }

    void loadGruposActivos();
    return () => {
      active = false;
    };
  }, [contextConfig?.mode, role, email, user?.id, user?.personaId]);

  if (contextConfig?.mode === 'planteles') {
    return (
      <aside className="context-sidebars" aria-label="Contexto de planteles">
        <aside className="context-sidebar context-sidebar-planteles" aria-label="Planteles">
          <header className="context-sidebar-header">
            <span>{contextConfig.title}</span>
          </header>
          <PlantelesAcordeon detailItems={contextConfig.detailItems ?? []} idPrefix="context" />
        </aside>
      </aside>
    );
  }

  if (contextConfig?.mode === 'activeGroups') {
    return (
      <aside className="context-sidebars" aria-label={contextConfig.title}>
        <aside className="context-sidebar context-sidebar-planteles" aria-label={contextConfig.title}>
          <header className="context-sidebar-header">
            <span>{contextConfig.title}</span>
          </header>
          <nav className="context-sidebar-list">
            {gruposActivos.map((grupo) => (
              <NavLink
                key={grupo.id}
                to={`/grupos/${grupo.id}`}
                className={({ isActive }) => `context-sidebar-item ${isActive ? 'active' : ''}`}
                title={grupo.nombre}
              >
                <i className="bi bi-collection"></i>
                <span>{grupo.nombre}</span>
              </NavLink>
            ))}
            {gruposActivos.length === 0 && (
              <span className="context-sidebar-empty">Sin grupos activos</span>
            )}
          </nav>
        </aside>
      </aside>
    );
  }

  return null;
}
