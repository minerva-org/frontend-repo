
import { Outlet } from 'react-router-dom';
import AppSidebar from './AppSidebar.tsx';
import { SidebarProvider } from '../context/SidebarContext.tsx';
import ContextSidebars from './ContextSidebars.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export default function AppLayout() {
  const { role } = useAuth();
  const esAlumno = role === 'alumno';

  return (
    <SidebarProvider>
      <article className="d-flex align-items-start min-vh-100 w-100">
        <AppSidebar />

        <main
          className="flex-grow-1"
          style={{ minWidth: 0 }}
        >
          <Outlet />
        </main>

        {!esAlumno && (
          <div
            className="flex-shrink-0 d-none d-lg-block"
            style={{ width: '11rem' }}
            aria-hidden="true"
          />
        )}

        <ContextSidebars />
      </article>
    </SidebarProvider>
  );
}
