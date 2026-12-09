
import { Outlet } from 'react-router-dom';
import AppSidebar from './AppSidebar.tsx';
import { SidebarProvider } from '../context/SidebarContext.tsx';
import ContextSidebars from './ContextSidebars.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export default function AppLayout() {
  const { role } = useAuth();

  return (
    <SidebarProvider>
      <article className="d-flex align-items-start min-vh-100 w-100">
        <AppSidebar />

        <main
          className={`flex-grow-1 ${
            role === 'alumno' ? 'w-100' : 'me-5'
          }`}
          style={{ minWidth: 0 }}
        >
          <Outlet />
        </main>

        <ContextSidebars />
      </article>
    </SidebarProvider>
  );
}
