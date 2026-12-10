export interface AlumnoFormState {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  email: string;
  numeroTelefono: string;
  calle: string;
  colonia: string;
  codigoPostal: string;
  municipio: string;
  estado: string;
  plantelId: number | null;
  password: string;
  nombreTutor: string;
  numeroTutor: string;
  fechaIngreso: string;
}

export interface QuizAlumno {
  id: string;
  titulo: string;
  grupoCode: string;
  grupoNombre: string;
  preguntas: number;
  segundosPorPregunta: number;
  abre: number;
  cierra: number;
}

export interface QuizAlumnoBackend {
  id?: string | number;
  titulo?: string;
  nombre?: string;
  grupoCode?: string;
  grupoId?: string | number;
  grupoNombre?: string;
  claveGrupo?: string;
  grupo?: string;
  preguntas?: number;
  totalPreguntas?: number;
  segundosPorPregunta?: number;
  duracionSegundos?: number;
  abre?: string | number;
  cierra?: string | number;
  inicio?: string | number;
  fin?: string | number;
  fechaInicio?: string | number;
  fechaFinalizacion?: string | number;
}

export interface GrupoAlumno {
  id: string;
  code: string;
  materia: string;
  grupo: string;
  docente: string;
  activos: number;
  proximos: number;
  pasados: number;
}

export interface GrupoAlumnoBackend {
  id: string;
  claveGrupo: string;
  nombre: string;
  periodoDescripcion: string | null;
  periodoCurso: string | null;
  activo: boolean;
  docenteId: string | null;
  plantelId: number | null;
  alumnosIds: string[];
}

export interface MisQuizCardProps {
  id: string;
  titulo: string;
  grupoCode: string;
  grupoNombre: string;
  preguntas?: number;
  segundosPorPregunta?: number;
  abre: number;
  cierra: number;
  activo: boolean;
  /** Ya cerró: se muestra como "Cerrado" y solo permite ver resultados. */
  pasado?: boolean;
  ahora: number;
  onOpenGroup: (grupoCode: string) => void;
  onStartQuiz: (grupoCode: string, quizId: string) => void;
  intento?: {finalizado:boolean};
}

export interface MisGrupoCardProps {
  id: string;
  materia: string;
  grupo: string;
  docente: string;
  activos: number;
  proximos: number;
  pasados: number;
  onClick: (code: string) => void;
}