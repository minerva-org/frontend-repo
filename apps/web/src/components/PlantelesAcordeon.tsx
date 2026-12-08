import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/ApiClient';
import type { ContextSidebarNavItem } from '../types/sidebarTypes';
import '../styles/ContextSidebars.css';

interface PlantelOption {
  id: number;
  nombre: string;
  activo: boolean;
}

interface PlantelesAcordeonProps {
  /** Opciones de cada plantel; `{plantelId}` en `to` se sustituye por su id. */
  detailItems: ContextSidebarNavItem[];
  /** Prefijo de los ids del submenú, para no repetirlos si hay dos acordeones montados. */
  idPrefix: string;
  /** Se llama al elegir una opción (p. ej. para cerrar el menú en móvil). */
  onNavigate?: () => void;
}

/**
 * Lista de planteles en acordeón: al elegir uno se despliegan sus opciones debajo.
 * La usan el sidebar de contexto (pantallas anchas) y el menú izquierdo (pantallas
 * angostas, donde el de contexto se oculta).
 */
export default function PlantelesAcordeon({ detailItems, idPrefix, onNavigate }: PlantelesAcordeonProps) {
  const { setSelectedPlantel } = useAuth();
  const location = useLocation();
  const [planteles, setPlanteles] = useState<PlantelOption[]>([]);
  /**
   * Plantel que el usuario abrió o cerró a mano, ligado a la navegación en la que
   * lo hizo (`location.key`). Al navegar a otra página deja de aplicar y manda la
   * ruta: si es el detalle de un plantel se despliega ese; si es una sección
   * general (menú izquierdo), todo queda plegado y sin marcar.
   */
  const [plantelManual, setPlantelManual] =
    useState<{ id: number | null; ruta: string } | null>(null);
  const plantelEnRuta = plantelDeRuta(detailItems, location.pathname, location.search);
  const expandedId = plantelManual?.ruta === location.key ? plantelManual.id : plantelEnRuta;

  useEffect(() => {
    let active = true;

    async function loadPlanteles() {
      try {
        const response = await apiClient.get<PlantelOption[]>('/api/planteles');
        if (active) {
          setPlanteles((response.data ?? []).filter((plantel) => plantel.activo !== false));
        }
      } catch {
        if (active) setPlanteles([]);
      }
    }

    void loadPlanteles();
    return () => {
      active = false;
    };
  }, []);

  return (
    <nav className="context-sidebar-list">
      {planteles.map((plantel) => {
        const expanded = expandedId === plantel.id;
        const submenuId = `${idPrefix}-plantel-${plantel.id}`;
        return (
          <div
            key={plantel.id}
            className={`context-sidebar-group ${expanded ? 'is-expanded' : ''}`}
          >
            <button
              type="button"
              className={`context-sidebar-item context-sidebar-toggle ${
                plantelEnRuta === plantel.id ? 'is-current' : ''
              }`}
              onClick={() => {
                setPlantelManual({ id: expanded ? null : plantel.id, ruta: location.key });
              }}
              aria-expanded={expanded}
              aria-controls={submenuId}
              title={plantel.nombre}
            >
              <i className="bi bi-building"></i>
              <span>{plantel.nombre}</span>
              <i className="bi bi-chevron-down context-sidebar-chevron" aria-hidden="true"></i>
            </button>
            {expanded && (
              <nav
                id={submenuId}
                className="context-sidebar-submenu"
                aria-label={`Opciones de ${plantel.nombre}`}
              >
                {detailItems.map((item) => {
                  const to = item.to.replace('{plantelId}', String(plantel.id));
                  return (
                    <NavLink
                      key={item.to}
                      to={to}
                      end={item.end}
                      onClick={() => {
                        setSelectedPlantel({ id: plantel.id, nombre: plantel.nombre });
                        onNavigate?.();
                      }}
                      className={({ isActive }) =>
                        `context-sidebar-item context-sidebar-subitem ${
                          isActive && plantelEnRuta === plantel.id ? 'active' : ''
                        }`
                      }
                    >
                      <i className={`bi ${item.icon}`}></i>
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            )}
          </div>
        );
      })}
      {planteles.length === 0 && (
        <span className="context-sidebar-empty">Sin planteles activos</span>
      )}
    </nav>
  );
}

/**
 * Plantel cuyo detalle se está viendo, según la ruta: una de las opciones del
 * submenú (p. ej. /catalogo-grupos?plantelId=3). En cualquier otra página, null.
 */
function plantelDeRuta(
  detailItems: { to: string }[],
  pathname: string,
  search: string,
): number | null {
  const enDetalle = detailItems.some((item) => item.to.split('?')[0] === pathname);
  if (!enDetalle) return null;
  const id = Number(new URLSearchParams(search).get('plantelId'));
  return Number.isFinite(id) && id > 0 ? id : null;
}
