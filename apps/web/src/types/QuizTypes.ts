export interface QuestionOptions {
  id: string;
  texto: string;
}

export interface QuestionQuiz {
  id: string;
  texto: string;
  opciones: QuestionOptions[];
}

export interface QuizData {
  titulo: string;
  tipoQuiz: string;
  inicio: string;
  fin: string;
  preguntas: QuestionQuiz[];
}

export interface QuizCatalogCardData {
  id: string;
  nombre: string;
  fechaCreacion?: string | null;
  fechaInicio?: string | null;
  fechaFinalizacion?: string | null;
  grupoId?: string | null;
}

export type QuizCatalogState = 'proximo' | 'activo' | 'pasado';

export interface QuizPreguntaPreview {
  id: string;
  descripcion?: string;
  enunciado?: string;
}

export interface QuizBackend {
  id: string;
  nombre: string;
  fechaCreacion?: string | null;
  fechaInicio?: string | null;
  fechaFinalizacion?: string | null;
  grupoId?: string | null;
}

export interface UnidadCatalogo {
  id: string;
  nombre: string;
  idMateria: string;
  numero?: number;
}

export interface TemaCatalogo {
  id: string;
  nombre: string;
  unidadId: string;
  numero?: number;
  numeroUnidad?: number;
}

export interface ConceptoCatalogo {
  id: string;
  nombre: string;
  temaId: string;
  idConceptoOrigen?: string | null;
}

export interface ContenidoCurriculoCatalogo {
  id: string;
  descripcion: string;
}

export interface ConceptoGrupoCatalogo {
  id: string;
  nombre: string;
  idTemaGrupo: string;
  idConceptoOrigen?: string | null;
  activo?: boolean;
  contenidos: ContenidoCurriculoCatalogo[];
}

export interface TemaGrupoCatalogo {
  id: string;
  nombre: string;
  numero?: number | null;
  idUnidadGrupo: string;
  idTemaOrigen?: string | null;
  activo?: boolean;
  conceptos: ConceptoGrupoCatalogo[];
}

export interface UnidadGrupoCatalogo {
  id: string;
  nombre: string;
  numero?: number | null;
  idMateria?: string | null;
  idGrupo?: string | null;
  idUnidadOrigen?: string | null;
  activo?: boolean;
  temas: TemaGrupoCatalogo[];
}

export interface CurriculoGrupoCatalogo {
  idGrupo: string;
  unidades: UnidadGrupoCatalogo[];
  fuentes: unknown[];
}

export interface Opcion {
  id: string;
  texto: string;
  esCorrecta: boolean;
}

export interface Pregunta {
  id: string;
  quizXPreguntaId?: string;
  unidadId: string;
  temaId: string;
  conceptoId: string;
  enunciado: string;
  opciones: Opcion[];
}

export interface PreguntaQuizResponse {
  id: string;
  descripcion: string;
  conceptoId: string;
}

export interface OpcionQuizResponse {
  id: string;
  descripcion: string;
  esCorrecta: boolean;
}

export interface QuizXPreguntaResponse {
  id: string;
  quizId: string;
  preguntaId: string;
}

export interface OpcionAlumno {
  id: string;
  descripcion: string;
}

export interface PreguntaAlumno {
  id: string;
  descripcion: string;
  numero: number;
  total: number;
  opciones: OpcionAlumno[];
}

export interface IntentoResponse {
  intentoId: string;
  quizId: string;
  fechaFinalizacion: string;
  finalizado: boolean;
  preguntaActual: PreguntaAlumno | null;
}

export interface ResultadoIntento {
  correctas: number;
  enBlanco: number;
  total: number;
}

export interface ResultadoPreguntaAlumno {
  numero: number;
  preguntaId: string;
  pregunta: string;
  conceptoId: string;
  conceptoDescripcion: string;
  opcionElegida: string | null;
  opcionCorrecta: string;
  resultado: 'CORRECTA' | 'INCORRECTA' | 'EN_BLANCO';
  cambiosPantalla: number;
}

export interface DesgloseResultadoAlumno {
  alumnoId: string;
  alumnoNombre: string;
  grupoId: string;
  grupoClave: string;
  grupoNombre: string;
  intentoId: string;
  finalizado: boolean;
  correctas: number;
  total: number;
  calificacion: number;
  respuestas: ResultadoPreguntaAlumno[];
}

export interface QuizGenerationOption {
  text: string;
  isCorrect: boolean;
}

export interface QuizGenerationQuestion {
  conceptId: string;
  conceptName?: string;
  question: string;
  evidence: string;
  options: QuizGenerationOption[];
}

export interface QuizGenerationDistribucion {
  unidadNumero: number | null;
  unidad: string;
  tema: string;
  conceptId: string;
  concepto: string;
  planificadas: number;
  generadas: number;
}

/** Cómo interpretó el servicio la solicitud y qué tanto la cumplió. */
export interface QuizGenerationResumen {
  solicitadas: number;
  planificadas: number;
  generadas: number;
  limiteAplicado: boolean;
  advertencias: string[];
  distribucion: QuizGenerationDistribucion[];
}

export interface QuizGenerationResult {
  questions: QuizGenerationQuestion[];
  resumen?: QuizGenerationResumen | null;
}

export type EtapaGeneracionQuiz =
  | 'INTERPRETANDO'
  | 'PLANIFICANDO'
  | 'GENERANDO'
  | 'VALIDANDO'
  | 'CORRIGIENDO'
  | 'FUERA_DE_ALCANCE';

/** Avance medible de una tarea por etapas. */
export interface AvanceTarea {
  etapa: EtapaGeneracionQuiz | string;
  actual: number | null;
  total: number | null;
  advertencias: string[];
}

export interface QuizGenerationTaskStatus {
  tareaId: string;
  tipo: 'QUIZ_GENERATE';
  estado: 'EN_COLA' | 'PROCESANDO' | 'COMPLETADA' | 'ERROR';
  progreso: string | null;
  resultado: QuizGenerationResult | null;
  error: string | null;
  avance?: AvanceTarea | null;
}

export interface RespuestaRequest {
  preguntaId: string;
  opcionId: string | null;
  cambiosPantalla: number;
}