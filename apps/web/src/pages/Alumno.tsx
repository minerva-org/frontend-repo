
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../services/ApiClient';
import '../styles/Alumno.css';
import { useSidebar } from '../context/SidebarContext.tsx';
import SidebarToggleIcon from '../components/common/SidebarToggleIcon.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  GrupoAlumnoBackend,
  QuizAlumnoBackend,
} from '../types/AlumnoTypes';
import MisQuizCard from '../components/alumno/MisQuizCard.tsx';
import '../styles/MisGrupos.css';

interface QuizAlumno {
  id: string;
  titulo: string;
  grupoCode: string;
  grupoNombre: string;
  abre: number;
  cierra: number;
}

interface IntentoAlumno {
  quizId: string;
  intentoId: string;
  finalizado: boolean;
}

const MIN = 60_000;

type FiltroQuiz = 'activos' | 'proximos' | 'pasados';

const FILTROS: { id: FiltroQuiz; etiqueta: string; icono: string }[] = [
  { id: 'activos', etiqueta: 'Activos', icono: 'bi-play-circle' },
  { id: 'proximos', etiqueta: 'Próximos', icono: 'bi-clock' },
  { id: 'pasados', etiqueta: 'Pasados', icono: 'bi-check-circle' },
];

const VACIO_FILTRO: Record<FiltroQuiz | 'todos', string> = {
  todos: 'No tienes quizzes activos ni próximos.',
  activos: 'No tienes quizzes activos en este momento.',
  proximos: 'No tienes quizzes próximos.',
  pasados: 'Aún no tienes quizzes cerrados.',
};

function textoSaludo(activos: number): string {
  if (activos === 0) return 'No tienes quizzes activos por ahora.';
  if (activos === 1) return 'Tienes 1 quiz activo esperando.';
  return `Tienes ${activos} quizzes activos esperando.`;
}


function obtenerFecha(
  fechaISO: unknown,
  fechaAlternativa: unknown
): number {
  const convertir = (valor: unknown): number => {
    if (typeof valor === 'number') {
      return valor;
    }

    if (typeof valor !== 'string' || !valor.trim()) {
      return NaN;
    }

    const texto = valor.trim();

    if (/^\d+(\.\d+)?$/.test(texto)) {
      return Number(texto);
    }

    return Date.parse(texto);
  };

  const fechaPrincipal = convertir(fechaISO);

  if (Number.isFinite(fechaPrincipal)) {
    return fechaPrincipal;
  }

  return convertir(fechaAlternativa);
}


export default function AlumnoInicio() {
  const navigate = useNavigate();
  const { toggleSidebar } = useSidebar();
  const { user } = useAuth();

  const nombreAlumno =
    `${user?.nombre ?? ''}`.trim() || user?.email || 'Alumno';

  const [ahora, setAhora] = useState(() => Date.now());
  const [quizzes, setQuizzes] = useState<QuizAlumno[]>([]);
  const [grupos, setGrupos] = useState<GrupoAlumnoBackend[]>([]);
  const [intentos, setIntentos] = useState<IntentoAlumno[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Sin filtro se ven activos y próximos; cada contador filtra la lista. */
  const [filtro, setFiltro] = useState<FiltroQuiz | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setAhora(Date.now());
    }, MIN);

    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    async function cargarDatos() {
      try {
        setLoading(true);
        setError(null);

        const [
          gruposResponse,
          quizzesResponse,
          intentosResponse,
        ] = await Promise.all([
          apiClient.get<GrupoAlumnoBackend[]>(
            '/api/grupos/mis-grupos'
          ),
          apiClient.get<QuizAlumnoBackend[]>(
            '/api/quizzes'
          ),
          apiClient.get<IntentoAlumno[]>(
            '/api/quizzes/mis-intentos'
          ),
        ]);

        const misGrupos = gruposResponse.data ?? [];
        const misIntentos = intentosResponse.data ?? [];

        setGrupos(misGrupos);
        setIntentos(misIntentos);

        const gruposIds = new Set(
          misGrupos.map((grupo) => String(grupo.id))
        );

        const quizzesFiltrados = (
          quizzesResponse.data ?? []
        ).filter(
          (quiz) =>
            quiz.grupoId != null &&
            gruposIds.has(String(quiz.grupoId))
        );

        const datos: QuizAlumno[] = quizzesFiltrados
          .map((quiz) => {
            const grupo = misGrupos.find(
              (g) => String(g.id) === String(quiz.grupoId)
            );

            const abre = obtenerFecha(
              quiz.fechaInicio ?? quiz.inicio,
              quiz.abre
            );

            const cierra = obtenerFecha(
              quiz.fechaFinalizacion ?? quiz.fin,
              quiz.cierra
            );

            return {
              id: String(quiz.id ?? ''),
              titulo:
                quiz.nombre ??
                quiz.titulo ??
                'Quiz sin título',
              grupoCode: String(
                grupo?.id ?? quiz.grupoId ?? ''
              ),
              grupoNombre:
                grupo?.nombre ??
                grupo?.claveGrupo ??
                'Grupo',
              abre,
              cierra,
            };
          })
          .filter(
            (quiz) =>
              quiz.id !== '' &&
              Number.isFinite(quiz.abre) &&
              Number.isFinite(quiz.cierra)
          );

        setQuizzes(datos);
      } catch (error) {
        console.error(
          'Error al cargar los datos del alumno:',
          error
        );

        setError(
          'No se pudieron cargar los grupos o quizzes.'
        );
      } finally {
        setLoading(false);
      }
    }

    void cargarDatos();
  }, []);

  const intentosFinalizados = useMemo(
    () =>
      new Set(
        intentos
          .filter((intento) => intento.finalizado)
          .map((intento) => String(intento.quizId))
      ),
    [intentos]
  );

  const vigentes = useMemo(
    () =>
      quizzes
        .filter((quiz) => quiz.cierra > ahora)
        .map((quiz) => ({
          ...quiz,
          activo: quiz.abre <= ahora,
        })),
    [ahora, quizzes]
  );

  const activos = useMemo(
    () =>
      vigentes
        .filter(
          (quiz) =>
            quiz.activo &&
            !intentosFinalizados.has(quiz.id)
        )
        .sort((a, b) => a.cierra - b.cierra),
    [vigentes, intentosFinalizados]
  );

  const proximos = useMemo(
    () =>
      vigentes
        .filter((quiz) => !quiz.activo)
        .sort((a, b) => a.abre - b.abre),
    [vigentes]
  );

  /** Abiertos ahora, respondidos o no; el más próximo a cerrar primero. */
  const abiertos = useMemo(
    () =>
      vigentes
        .filter((quiz) => quiz.activo)
        .sort((a, b) => a.cierra - b.cierra),
    [vigentes]
  );

  /** Ya cerrados; el más reciente primero. */
  const pasados = useMemo(
    () =>
      quizzes
        .filter((quiz) => quiz.cierra <= ahora)
        .map((quiz) => ({ ...quiz, activo: false }))
        .sort((a, b) => b.cierra - a.cierra),
    [ahora, quizzes]
  );

  const conteos: Record<FiltroQuiz, number> = {
    activos: abiertos.length,
    proximos: proximos.length,
    pasados: pasados.length,
  };

  const listaQuizzes = useMemo(() => {
    if (filtro === 'activos') return abiertos;
    if (filtro === 'proximos') return proximos;
    if (filtro === 'pasados') return pasados;
    return [...abiertos, ...proximos];
  }, [filtro, abiertos, proximos, pasados]);

  const gruposConConteos = useMemo(
    () =>
      grupos
        .filter((grupo) => grupo.activo !== false)
        .map((grupo) => {
          const quizzesGrupo = quizzes.filter(
            (quiz) =>
              quiz.grupoCode === String(grupo.id)
          );

          return {
            grupo,
            activos: quizzesGrupo.filter(
              (quiz) =>
                quiz.abre <= ahora &&
                quiz.cierra > ahora &&
                !intentosFinalizados.has(quiz.id)
            ).length,
            proximos: quizzesGrupo.filter(
              (quiz) =>
                quiz.abre > ahora &&
                quiz.cierra > ahora
            ).length,
            pasados: quizzesGrupo.filter(
              (quiz) => quiz.cierra <= ahora
            ).length,
          };
        }),
    [ahora, grupos, quizzes, intentosFinalizados]
  );

  return (
    <article className="al-screen">
      <header className="al-topbar">
        <article className="al-topbar-side">
          <button
            className="al-icon-btn-plain"
            onClick={toggleSidebar}
            title="Mostrar u ocultar menú"
            aria-label="Mostrar u ocultar menú"
          >
            <SidebarToggleIcon className="al-icon" />
          </button>

          <span className="al-topbar-title">
            Alumno
          </span>
        </article>
      </header>

      <main className="al-content">
        <section className="al-intro">
          <h1 className="al-title">
            Inicio
          </h1>

          <p className="al-greeting">
            Hola, {nombreAlumno}. {textoSaludo(activos.length)}
          </p>

          <article className="al-counters" role="group" aria-label="Filtrar quizzes">
            {FILTROS.map(({ id, etiqueta, icono }) => (
              <button
                type="button"
                key={id}
                className={`al-counter al-counter-${id} ${filtro === id ? 'is-selected' : ''}`}
                aria-pressed={filtro === id}
                title={filtro === id ? 'Quitar filtro' : `Ver solo ${etiqueta.toLowerCase()}`}
                onClick={() => setFiltro((actual) => (actual === id ? null : id))}
              >
                <i className={`bi ${icono}`} aria-hidden="true" />
                {etiqueta} <strong>{conteos[id]}</strong>
              </button>
            ))}
          </article>
        </section>

        {loading && (
          <p className="al-empty">
            Cargando quizzes...
          </p>
        )}

        {error && (
          <p className="al-empty">
            {error}
          </p>
        )}

        {!loading && !error && (
          <section className="mb-3">
            <article className="d-flex align-items-center justify-content-between gap-3 mb-3">
              <h2 className="h5 fw-bold mb-0">
                Mis quizzes
                {filtro && (
                  <span className="al-filtro-actual">
                    {' · '}
                    {FILTROS.find((item) => item.id === filtro)?.etiqueta}
                  </span>
                )}
              </h2>

              {filtro ? (
                <button
                  type="button"
                  className="al-group-link"
                  onClick={() => setFiltro(null)}
                >
                  Quitar filtro
                </button>
              ) : (
                <span className="text-secondary small">
                  {listaQuizzes.length}{' '}
                  {listaQuizzes.length === 1
                    ? 'quiz'
                    : 'quizzes'}
                </span>
              )}
            </article>

            {listaQuizzes.length === 0 && (
              <p className="al-empty">
                {VACIO_FILTRO[filtro ?? 'todos']}
              </p>
            )}

            <article className="al-list">
              {listaQuizzes.map((quiz) => (
                <MisQuizCard
                  key={`${quiz.grupoCode}-${quiz.id}`}
                  id={quiz.id}
                  titulo={quiz.titulo}
                  grupoCode={quiz.grupoCode}
                  grupoNombre={quiz.grupoNombre}
                  abre={quiz.abre}
                  cierra={quiz.cierra}
                  activo={quiz.activo}
                  pasado={quiz.cierra <= ahora}
                  ahora={ahora}
                  intento={intentos.find(
                    (intento) =>
                      String(intento.quizId) === quiz.id
                  )}
                  onOpenGroup={(code) =>
                    navigate(`/grupos/${code}`)
                  }
                  onStartQuiz={(code, quizId) =>
                    navigate(
                      `/grupos/${code}/quizzes/${quizId}/resolver`
                    )
                  }
                />
              ))}
            </article>
          </section>
        )}
        {!loading && !error && (
          <section>
            <article className="d-flex align-items-center justify-content-between gap-3 mb-3">
              <h2 className="h5 fw-bold mb-0">
                Mis grupos
              </h2>

              <span className="text-secondary small">
                {gruposConConteos.length}{' '}
                {gruposConConteos.length === 1
                  ? 'grupo'
                  : 'grupos'}
              </span>
            </article>

            {gruposConConteos.length === 0 ? (
              <p className="al-empty">
                Todavía no perteneces a ningún grupo.
              </p>
            ) : (
              <article className="mg-grid">
                {gruposConConteos.map(
                  ({
                    grupo,
                    activos: activosGrupo,
                    proximos: proximosGrupo,
                    pasados,
                  }) => (
                    <button
                      type="button"
                      key={grupo.id}
                      className="mg-card"
                      onClick={() =>
                        navigate(`/grupos/${grupo.id}`)
                      }
                    >
                      <h2 className="mg-card-title">
                        {grupo.nombre}
                      </h2>

                      <p className="mg-card-meta">
                        {grupo.periodoDescripcion}{' '}
                        {grupo.periodoCurso}
                        {' · '}
                        {grupo.alumnosIds?.length || 0} alumnos
                      </p>

                      <article className="mg-pills">
                        <span className="mg-pill mg-pill-activo">
                          <i className="bi bi-circle-fill" />{' '}
                          Grupo activo
                        </span>
                      </article>

                      <article className="mg-pills">
                        <span className="mg-pill">
                          <i className="bi bi-play-circle" />{' '}
                          Activas: {activosGrupo}
                        </span>

                        <span className="mg-pill">
                          <i className="bi bi-clock" />{' '}
                          Próximas: {proximosGrupo}
                        </span>

                        <span className="mg-pill">
                          <i className="bi bi-check-circle" />{' '}
                          Pasadas: {pasados}
                        </span>
                      </article>
                    </button>
                  )
                )}
              </article>
            )}
          </section>
        )}

      </main>
    </article>
  );
}
