import { useAuth } from '../context/AuthContext.tsx';
import Sidebar from './Sidebar.tsx';
import { contextSidebarConfigByRole, sidebarConfigByRole } from '../services/sidebarConfig.ts';

export default function AppSidebar() {
  const { role } = useAuth();
  if (!role) return null;

  const config = sidebarConfigByRole[role];
  if (!config) return null;

  // En pantallas angostas el sidebar de contexto se oculta: su selector de planteles pasa a este menú.
  const contextConfig = contextSidebarConfigByRole[role];
  const plantelesItems = contextConfig?.mode === 'planteles' ? contextConfig.detailItems ?? [] : undefined;

  return (
    <Sidebar
      config={config}
      plantelesItems={plantelesItems}
      plantelesTitle={contextConfig?.title}
    />
  );
}
