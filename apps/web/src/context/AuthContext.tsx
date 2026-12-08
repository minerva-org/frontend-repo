import { createContext, useState, type ReactNode, useContext } from 'react';
import { login as loginService, type LoginResponse } from '../services/authService.ts';
import { fetchPersonaActual } from '../services/personaService.ts';
import type { UserRole } from '../types/types.ts';

interface SelectedPlantel {
  id: number;
  nombre: string;
}

interface AuthContextType {
  token: string | null;
  role: UserRole | null;
  effectiveRole: UserRole | null;
  username: string | null;
  email: string | null;
  selectedPlantel: SelectedPlantel | null;
  setSelectedPlantel: (next: SelectedPlantel | null) => void;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<LoginResponse>;
  logout: () => void;
  user: AuthUser | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('token') || null);
  const [role, setRole] = useState<UserRole | null>(() => {
    return sessionStorage.getItem('role') as UserRole | null;
    
  });
  const [username, setUsername] = useState<string | null>(() => sessionStorage.getItem('username') || null);
  const [email, setEmail] = useState<string | null>(() => sessionStorage.getItem('email') || null);
  const [selectedPlantel, setSelectedPlantelState] = useState<SelectedPlantel | null>(() => {
    const raw = sessionStorage.getItem('selectedPlantel');
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as SelectedPlantel;
      if (typeof parsed?.id === 'number' && typeof parsed?.nombre === 'string') return parsed;
      return null;
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const storedUser = sessionStorage.getItem('user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const effectiveRole: UserRole | null = role;

  function setSelectedPlantel(next: SelectedPlantel | null) {
    if (!next) {
      setSelectedPlantelState(null);
      sessionStorage.removeItem('selectedPlantel');
      return;
    }

    setSelectedPlantelState(next);
    sessionStorage.setItem('selectedPlantel', JSON.stringify(next));
  }

  async function login(usernameInput: string, password: string) {
    const data = await loginService(usernameInput, password);
    console.log('Respuesta del login:', data);

    const nextRole = data.role;

    setToken(data.token);
    setRole(nextRole);
    setUsername(usernameInput);
    setEmail(usernameInput);

    sessionStorage.setItem('token', data.token);
    if (nextRole) {
      sessionStorage.setItem('role', nextRole);
    } else {
      sessionStorage.removeItem('role');
    }
    sessionStorage.setItem('username', usernameInput);
    sessionStorage.setItem('email', usernameInput);

    setSelectedPlantelState(null);
    sessionStorage.removeItem('selectedPlantel');

    const loginData = data as LoginResponse & {
      personaId?: string;
      usuario?: AuthUser;
      user?: AuthUser;
    };

    let personaActual = null;

    try {
      const response = await fetchPersonaActual();
      personaActual = response.data;
    } catch (error) {
      console.error('No se pudieron cargar los datos de la persona:', error);
    }

    const loggedUser: AuthUser = {
      ...(loginData.usuario ?? loginData.user),

      id: personaActual?.id
        ?? loginData.personaId
        ?? '',

      personaId: loginData.personaId,

      nombre: personaActual?.nombre
        ?? loginData.usuario?.nombre
        ?? loginData.user?.nombre,

      apellido: personaActual
        ? [
            personaActual.apellidoPaterno,
            personaActual.apellidoMaterno,
          ].filter(Boolean).join(' ')
        : loginData.usuario?.apellido ?? loginData.user?.apellido,

      email: personaActual?.email
        ?? loginData.usuario?.email
        ?? loginData.user?.email
        ?? usernameInput,

      rol: loginData.usuario?.rol
        ?? loginData.user?.rol
        ?? String(nextRole ?? ''),
    };

    setUser(loggedUser);
    sessionStorage.setItem('user', JSON.stringify(loggedUser));

    return data;
  }

  function logout() {
    setToken(null);
    setRole(null);
    setUsername(null);
    setEmail(null);
    setUser(null);
    setSelectedPlantelState(null);
    
    sessionStorage.clear();
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        role,
        effectiveRole,
        username,
        email,
        user,
        selectedPlantel,
        setSelectedPlantel,
        isAuthenticated: !!token,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}

interface AuthUser {
  id?: string;
  personaId?: string;
  nombre?: string;
  apellido?: string;
  email?: string;
  rol?: string;
}