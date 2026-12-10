import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import logo from '../assets/logo.webp';
import { GRUPO_PENDIENTE_KEY } from './UnirseAGrupo.tsx'
import '../styles/Login.css';

function initialDestination(role: string | null | undefined) {
  switch (role) {
    case 'alumno':
      return '/alumno';
    case 'directorGeneral':
    case 'directorPlantel':
    case 'coordinador':
    case 'docente':
      return '/metricas-tronco-comun';
    default:
      return '/grupos';
  }
}

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState<{
    tipo: 'error' | 'recuperar';
    title: string;
    subtitle: string;
    message: string;
  } | null>(null);
  const { login, isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const btnAceptar = useRef<HTMLButtonElement>(null);

  const showError = (message: string) => setModal({
    tipo: 'error',
    title: 'No se pudo iniciar sesión',
    subtitle: 'Revisa tus datos e inténtalo de nuevo',
    message,
  });

  useEffect(() => {
    if (isAuthenticated && location.pathname === '/login') {
      const pendiente = sessionStorage.getItem(GRUPO_PENDIENTE_KEY);
      if (pendiente) {
        navigate(`/unirse?grupoId=${encodeURIComponent(pendiente)}`, { replace: true });
        return;
      }
      navigate(initialDestination(role), { replace: true });
    }
  }, [isAuthenticated, location.pathname, navigate, role]);

  useEffect(() => {
    if (modal) {
      btnAceptar.current?.focus();
    }
  }, [modal]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password.trim()) {
      showError('Debe ingresar usuario y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const data = await login(trimmedUsername, password);
      const loginRole = data.role ?? role;

      const pendiente = sessionStorage.getItem(GRUPO_PENDIENTE_KEY);
      if(pendiente){
        navigate(`/unirse?grupoId=${encodeURIComponent(pendiente)}`, {
          replace: true,
        });
        return;
      }
      navigate(initialDestination(loginRole), { replace: true });
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Ocurrió un error inesperado');
      setPassword('');
    } finally {
      setLoading(false);
    }
  }

  function closeModal() {
    setModal(null);
  }

  function showPasswordRecovery() {
    setModal({
      tipo: 'recuperar',
      title: 'Recuperar contraseña',
      subtitle: 'Por seguridad, el restablecimiento lo hace tu plantel',
      message: 'Comunícate con tu coordinador asignado para que restablezca tu contraseña.',
    });
  }

   return (
    <article className="container-fluid min-vh-100 p-0">
      <article className="row g-0 min-vh-100 position-relative">
        <aside className="col-6 bg-primary">
        </aside>
        <section className="col-6 bg-light">
        </section>

        <section className="position-absolute top-50 start-50 translate-middle w-100 d-flex justify-content-center px-3">
          <form
            className="login-form bg-white border rounded-4 shadow p-3 p-md-4"
            style={{ width: '100%', maxWidth: '520px' }}
            onSubmit={handleSubmit}
            noValidate
          >
            <article>
              <article className="d-flex flex-column align-items-center gap-3 mb-4">
                <img
                  src={logo}
                  alt="Logo Seige"
                  width={220}
                  height={220}
                  className="login-logo object-fit-contain rounded-3 bg-light p-1"
                />

                <article>
                  <h1 className=" display-6 mb-0 fw-bold pt-2">
                    SeigeTEC
                  </h1>
                </article>
              </article>
            </article>

              <p className="h2 fw-bold mb-2 text-center pt-3">
                Inicio de sesión
              </p>

              <p className=" fw-bold mb-4 text-center">
                Bienvenido, usa tus credenciales para ingresar a la plataforma.
              </p>

              <article className="mb-3">
                <label htmlFor="username" className="form-label fw-semibold">
                  Correo
                </label>

                <input
                  id="username"
                  className="form-control form-control-lg"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Tu correo"
                  autoComplete="username"
                  required
                />
              </article>

            <article className="mb-4">
              <label htmlFor="password" className="form-label fw-semibold">
                Contraseña
              </label>

              <article className="input-group input-group-lg">
                <input
                  id="password"
                  className="form-control"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="btn bg-secondary border-0"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={showPassword}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'} text-white`} 
                    aria-hidden="true"
                  />
                </button>
              </article>
            </article>

            <button
              className="btn bg-secondary text-white btn-lg w-100"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Ingresando...' : 'Iniciar sesión'}
            </button>

            <button
              type="button"
              className="btn btn-link d-block mx-auto mt-3"
              onClick={showPasswordRecovery}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </form>
        </section>

      </article>

      {modal && (
        <article className="login-modal-backdrop">
          <article
            className={`login-modal login-modal-${modal.tipo}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-modal-title"
            aria-describedby="login-modal-message"
          >
            <header className="login-modal-header">
              <span className="login-modal-icon" aria-hidden="true">
                <i className={`bi ${modal.tipo === 'error' ? 'bi-exclamation-triangle' : 'bi-key'}`} />
              </span>
              <article>
                <h2 className="login-modal-title" id="login-modal-title">
                  {modal.title}
                </h2>
                <p className="login-modal-subtitle">{modal.subtitle}</p>
              </article>
            </header>

            <section className="login-modal-body">
              {modal.tipo === 'recuperar' ? (
                <article className="login-modal-info" id="login-modal-message">
                  <i className="bi bi-person-badge" aria-hidden="true" />
                  <p className="mb-0">{modal.message}</p>
                </article>
              ) : (
                <p className="login-modal-text" id="login-modal-message">
                  {modal.message}
                </p>
              )}
            </section>

            <footer className="login-modal-actions">
              <button
                ref={btnAceptar}
                type="button"
                className="login-modal-button"
                onClick={closeModal}
              >
                Entendido
              </button>
            </footer>
          </article>
        </article>
      )}
    </article>
  );
}

