import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSidebar } from '../context/SidebarContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import SidebarToggleIcon from '../components/common/SidebarToggleIcon.tsx';
import TaskGeneratingOverlay from '../components/common/TaskGeneratingOverlay.tsx';
import Toast, { type ToastData } from '../components/common/Toast.tsx';
import { apiClient } from '../services/ApiClient';
import '../styles/QuizNuevo.css';
import {
  conceptosConContenido,
  mapearCurriculoQuiz,
  poolContenidoQuiz,
  promptConSubtemas,
} from '../utils/quizCurriculo';
import QuizContenidoPool from '../components/quizzes/QuizContenidoPool.tsx';
import { esPromptFueraDeAlcance, mensajeAdvertenciaQuiz } from '../utils/quizResumen';
import { etiquetaTema, etiquetaUnidad } from '../utils/curriculoNumeracion';
import { useTaskPolling } from '../hooks/useTaskPolling';
import {
  createQuizGenerationTask,
  getQuizGenerationTask,
  cancelQuizGenerationTask,
} from '../services/QuizIaService';

import type {
  QuizBackend,
  UnidadCatalogo,
  TemaCatalogo,
  ConceptoCatalogo,
  Opcion,
  Pregunta,
  PreguntaQuizResponse,
  OpcionQuizResponse,
  QuizXPreguntaResponse,
  CurriculoGrupoCatalogo,
  QuizGenerationTaskStatus,
} from '../types/QuizTypes';

import { obtenerPeriodoActual, obtenerPeriodos } from '../services/periodoService.ts';
import type { Periodo} from '../types/PeriodoTypes.ts';
import axios from 'axios';

interface GrupoQuizBackend {
  id: string;
  nombre: string;
}

let contId = 0;
function newId(prefijo: string): string {
  contId += 1;
  return `${prefijo}-${Date.now()}-${contId}`;
}

function emptyOpcion(): Opcion {
  return { id: newId('op'), texto: '', esCorrecta: false };
}

function emptyPregunta(unidadId = '', temaId = ''): Pregunta {
  return {
    id: newId('preg'),
    unidadId,
    temaId,
    conceptoId: '',
    enunciado: '',
    opciones: [emptyOpcion(), emptyOpcion()],
  };
}

function combinarFechaHora(fecha: string, hora: string): Date | null {
  if (!fecha || !hora) return null;
  const d = new Date(`${fecha}T${hora}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default function QuizNuevo() {
  const { code, quizId } = useParams<{ code: string; quizId?: string }>();
  const navigate = useNavigate();
  const { toggleSidebar } = useSidebar();
  const { role } = useAuth();
  const puedeGestionar =
    role === 'docente' ||
    role === 'coordinador' ||
    role === 'dev';
  const esEdicion = !!quizId;

  const [unidades, setUnidades] = useState<UnidadCatalogo[]>([]);
  const [temas, setTemas] = useState<TemaCatalogo[]>([]);
  const [conceptos, setConceptos] = useState<ConceptoCatalogo[]>([]);
  const [titulo, setTitulo] = useState('');
  const [fechaApertura, setFechaApertura] = useState('');
  const [horaApertura, setHoraApertura] = useState('');
  const [fechaCierre, setFechaCierre] = useState('');
  const [horaCierre, setHoraCierre] = useState('');
  const [preguntas, setPreguntas] = useState<Pregunta[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Guardado en curso: bloquea la pantalla y permite cancelarlo.
  const [guardando, setGuardando] = useState(false);
  const [cancelandoGuardado, setCancelandoGuardado] = useState(false);
  const [avanceGuardado, setAvanceGuardado] = useState({ actual: 0, total: 0 });
  const guardadoControllerRef = useRef<AbortController | null>(null);
  // Respuesta del filtro de alcance: orienta sobre lo que puede hacer el agente (no es un error).
  const [orientacionPrompt, setOrientacionPrompt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [quizCargado, setQuizCargado] = useState(false);
  const [preguntasEliminadas, setPreguntasEliminadas] = useState<{preguntaId:string; quizXPreguntaId?:string}[]>([]);
  const [opcionesOriginales, setOpcionesOriginales] = useState<Record<string, Opcion[]>>({});
  const [nombreGrupo, setNombreGrupo] = useState('');
  const [quizPrompt, setQuizPrompt] = useState('');
  const [quizCurriculo, setQuizCurriculo] = useState<CurriculoGrupoCatalogo | null>(null);
  /** Subtemas elegidos en el pool; se agregan al prompt al generar. */
  const [subtemasQuiz, setSubtemasQuiz] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastData | null>(null);
  const cerrarToast = useCallback(() => { setToast(null);}, []);

  const [periodoActivo, setPeriodoActivo] = useState<Periodo | null>(null);

  const temasDeUnidad = useMemo(
    () => (unidadId: string) => temas.filter((tema) => tema.unidadId === unidadId),
    [temas],
  );

  const conceptosDeTema = useMemo(
    () => (temaId: string) => conceptos.filter((concepto) => concepto.temaId === temaId),
    [conceptos],
  );

  const quizPolling = useTaskPolling<QuizGenerationTaskStatus>({
    enabled: true,
    fetchStatus: (tareaId) =>
      getQuizGenerationTask(code ?? '', tareaId),
    cancelStatus: (tareaId) =>
      cancelQuizGenerationTask(code ?? '', tareaId),
  });

  const generandoPreguntas =
    quizPolling.taskId !== null
    && quizPolling.status?.estado !== 'COMPLETADA'
    && quizPolling.status?.estado !== 'ERROR';

  const hayConceptosConContenido = useMemo(
    () => quizCurriculo !== null
      && conceptosConContenido(quizCurriculo).length > 0,
    [quizCurriculo],
  );
  const poolQuiz = useMemo(
    () => (quizCurriculo ? poolContenidoQuiz(quizCurriculo) : []),
    [quizCurriculo],
  );

  useEffect(() => {
    if (!quizPolling.error) return;
    setError(quizPolling.error);
  }, [quizPolling.error]);

  useEffect(() => {
    async function cargarPeriodoActivo() {
      try {
        const [periodos, configuracion] = await Promise.all([
          obtenerPeriodos(),
          obtenerPeriodoActual(),
        ]);

        const activo = periodos.find(
          (periodo) => periodo.id === configuracion.valor,
        );

        setPeriodoActivo(activo ?? null);
      } catch (error) {
        console.error('Error cargando periodo activo:', error);
        setPeriodoActivo(null);
      }
    }
    void cargarPeriodoActivo();
  }, []);

  useEffect(() => {
    if (quizPolling.status?.estado === 'ERROR') {
      if (esPromptFueraDeAlcance(quizPolling.status)) {
        setOrientacionPrompt(quizPolling.status.error);
      } else {
        setError(
          quizPolling.status.error
          || 'No se pudieron generar las preguntas.',
        );
      }
      quizPolling.reset();
    }
    if (quizPolling.status?.estado !== 'COMPLETADA') return;
    const resultado = quizPolling.status.resultado;
    if (!resultado?.questions?.length) {
      setError('El servicio de IA no devolvió preguntas válidas.');
      quizPolling.reset();
      return;
    }

    const preguntasIncompletas = resultado.questions.find(
      (question) => !question.question?.trim()
        || !question.conceptName?.trim()
        || !question.conceptId?.trim(),
    );
    if (preguntasIncompletas) {
      setError('El modelo devolvió una pregunta incompleta.');
            quizPolling.reset();
      return;
    }

    const mappedQuestions = resultado.questions.map((question) => {
      const concepto = conceptos.find(
        (item) =>
          item.id === question.conceptId
          || item.idConceptoOrigen === question.conceptId
          || (!!question.conceptName && item.nombre.localeCompare(
            question.conceptName,
            'es',
            { sensitivity: 'base' },
          ) === 0),
      );
      const tema = concepto
        ? temas.find((item) => item.id === concepto.temaId)
        : undefined;
      const unidad = tema
        ? unidades.find((item) => item.id === tema.unidadId)
        : undefined;
      return { question, concepto, tema, unidad };
    });
    const noAsociada = mappedQuestions.find(
      ({ concepto }) => !concepto,
    );
    if (noAsociada) {
      setError(
        `No se pudo asociar la pregunta generada al subtema "${noAsociada.question.conceptName || noAsociada.question.conceptId}".`,
      );
      quizPolling.reset();
      return;
    }

    const generated = mappedQuestions.map(({ question, concepto, tema, unidad }) => {
      return {
        id: newId('preg'),
        unidadId: unidad?.id ?? '',
        temaId: tema?.id ?? '',
        conceptoId: concepto!.id,
        enunciado: question.question,
        opciones: question.options.map((option) => ({
          id: newId('op'),
          texto: option.text,
          esCorrecta: option.isCorrect,
        })),
      };
    });
    setPreguntas(generated);
    const advertencia = mensajeAdvertenciaQuiz(resultado.resumen);
    if (advertencia) {
      setToast({ mensaje: advertencia, tipo: 'advertencia' });
    }
    quizPolling.reset();
  }, [quizPolling.status]);

  useEffect(() => {
    async function cargarCatalogo() {
      try {
        if (!code) {
          throw new Error('No se pudo identificar el grupo del quiz.');
        }

        const [grupoResponse, curriculoResponse] = await Promise.all([
          apiClient.get<GrupoQuizBackend>(
            `/api/grupos/${encodeURIComponent(code)}`,
          ),
          apiClient.get<CurriculoGrupoCatalogo>(
            `/api/grupos/${encodeURIComponent(code)}/curriculo`,
          ),
        ]);
        setNombreGrupo(grupoResponse.data?.nombre?.trim() || code);
        const curriculo = curriculoResponse.data;
        setQuizCurriculo(curriculo);

        const { unidades: unidadesData, temas: temasData, conceptos: conceptosData } =
          mapearCurriculoQuiz(curriculo);

        setUnidades(unidadesData);
        setTemas(temasData);
        setConceptos(conceptosData);

        if (!esEdicion) {
          setPreguntas([
            emptyPregunta(),
          ]);
        }
      } catch {
        setError('No se pudo cargar el currículo del grupo. Intenta recargar la página.');
      } finally {
        setLoading(false);
        setQuizCargado(true);
      }
    }

    void cargarCatalogo();
  }, [esEdicion, code]);

  useEffect(() => {
    if (!esEdicion || !quizId || !quizCargado) return;

    async function cargarQuizExistente() {
      try {
        setLoading(true);
        const [quizResponse, preguntasResponse, relacionesResponse] = await Promise.all([
          apiClient.get<QuizBackend>(`/api/quizzes/${quizId}`),
          apiClient.get<PreguntaQuizResponse[]>(`/api/quizzes/${quizId}/preguntas`),
          apiClient.get<QuizXPreguntaResponse[]>('/api/quiz-x-pregunta'), 
        ]);

        const quiz = quizResponse.data;
        const questionList = preguntasResponse.data ?? [];
        const relaciones = (relacionesResponse.data ?? []).filter((relacion) => relacion.quizId ===quizId);
        const preguntaMap = await Promise.all(
          questionList.map(async (pregunta) => {
            const opcionesResponse = await apiClient.get<OpcionQuizResponse[]>(`/api/opciones?preguntaId=${pregunta.id}`);
            const opciones = (opcionesResponse.data ?? []).map((opcion) => ({
              id: opcion.id,
              texto: opcion.descripcion,
              esCorrecta: Boolean(opcion.esCorrecta),
            }));

            const concepto = conceptos.find((item) =>
              item.id === pregunta.conceptoId ||
              item.idConceptoOrigen === pregunta.conceptoId
            );
            const tema = concepto ? temas.find((item) => item.id === concepto.temaId) : undefined;
            const unidad = tema ? unidades.find((item) => item.id === tema.unidadId) : undefined;
            const relacion = relaciones.find((item) => 
            item.preguntaId ===pregunta.id);
            if(!relacion){
              throw new Error(`No se encontró la relacion del quiz para la pregunta ${pregunta.id}`,);
            }

            return {
              id: pregunta.id,
              quizXPreguntaId:relacion.id,
              unidadId: unidad?.id ?? '',
              temaId: tema?.id ?? '',
              conceptoId: concepto?.id ?? '',
              enunciado: pregunta.descripcion,
              opciones: opciones.length > 0 ? opciones : [emptyOpcion(), emptyOpcion()],
            } satisfies Pregunta;
          }),
        );

        setOpcionesOriginales(Object.fromEntries(preguntaMap.map((pregunta) => [
          pregunta.id,
          pregunta.opciones.map((opcion) => ({...opcion})),
        ])
      )
    );

        const fechaInicio = quiz.fechaInicio ? new Date(quiz.fechaInicio) : null;
        const fechaFinalizacion = quiz.fechaFinalizacion ? new Date(quiz.fechaFinalizacion) : null;

        setTitulo(quiz.nombre ?? '');
        setFechaApertura(
          fechaInicio && !Number.isNaN(fechaInicio.getTime())
            ? `${fechaInicio.getFullYear()}-${String(fechaInicio.getMonth() + 1).padStart(2, '0')}-${String(fechaInicio.getDate()).padStart(2, '0')}`
            : ''
        );

        setHoraApertura(
          fechaInicio && !Number.isNaN(fechaInicio.getTime())
            ? `${String(fechaInicio.getHours()).padStart(2, '0')}:${String(fechaInicio.getMinutes()).padStart(2, '0')}`
            : ''
        );

        setFechaCierre(
          fechaFinalizacion && !Number.isNaN(fechaFinalizacion.getTime())
            ? `${fechaFinalizacion.getFullYear()}-${String(fechaFinalizacion.getMonth() + 1).padStart(2, '0')}-${String(fechaFinalizacion.getDate()).padStart(2, '0')}`
            : ''
        );

        setHoraCierre(
          fechaFinalizacion && !Number.isNaN(fechaFinalizacion.getTime())
            ? `${String(fechaFinalizacion.getHours()).padStart(2, '0')}:${String(fechaFinalizacion.getMinutes()).padStart(2, '0')}`
            : ''
        );
        setPreguntas(preguntaMap.length > 0 ? preguntaMap : [emptyPregunta()]);
      } catch (error) {
        console.error('Error loading quiz:', error);
        setError('No se pudo cargar el quiz para editarlo.');
      } finally {
        setLoading(false);
      }
    }

    void cargarQuizExistente();
  }, [esEdicion, quizId, conceptos, temas, unidades,quizCargado]);

  function updatePregunta(id: string, cambios: Partial<Pregunta>) {
    setPreguntas((prev) => prev.map((pregunta) => (pregunta.id === id ? { ...pregunta, ...cambios } : pregunta)));
  }

  /** Nombres de los subtemas elegidos que siguen existiendo en el currículo. */
  function nombresSubtemasQuiz(): string[] {
    const nombres = new Map(
      poolQuiz.flatMap((unidad) =>
        unidad.temas.flatMap((tema) => tema.subtemas.map((s) => [s.id, s.nombre] as const))),
    );
    return subtemasQuiz.flatMap((id) => (nombres.has(id) ? [nombres.get(id)!] : []));
  }

  async function generarPreguntas() {
    if (!code) {
      setError('No se pudo identificar el grupo.');
      return;
    }
    if (!quizCurriculo) {
      setError('No se pudo cargar el currículo del grupo.');
      return;
    }

    if (conceptosConContenido(quizCurriculo).length === 0) {
      setError(
        'No hay subtemas con contenido relacionado. Agrega contenido a subtemas del currículo antes de generar preguntas.',
      );
      return;
    }

    setError(null);
    setOrientacionPrompt(null);
    quizPolling.begin();
    try {
      const tareaId = await createQuizGenerationTask(code, {
        prompt: promptConSubtemas(quizPrompt, nombresSubtemasQuiz())
          || 'Genera 10 preguntas variadas, combinando verdadero/falso y opcion multiple.',
        arbol: quizCurriculo,
      });
      quizPolling.start(tareaId);
    } catch (caught) {
      quizPolling.reset();
      setError(
        caught instanceof Error
          ? caught.message
          : 'No se pudieron generar las preguntas.',
      );
    }
  }

  function handleCambiarUnidadPregunta(id: string, unidadId: string) {
    const nuevoTema = temasDeUnidad(unidadId)[0]?.id ?? '';
    updatePregunta(id, { unidadId, temaId: nuevoTema, conceptoId: '' });
  }

  function handleCambiarTemaPregunta(id: string, temaId: string) {
    updatePregunta(id, { temaId, conceptoId: '' });
  }

  function addQuestion() {
    setPreguntas((prev) => [
      ...prev,
      emptyPregunta(),
    ]);
  }

  function deleteQuestion(id: string) {
      if(preguntas.length <= 1) return;

      const preguntaEliminada = preguntas.find((pregunta) => pregunta.id ===id);

      if (!preguntaEliminada) return;

      if(!preguntaEliminada.id.startsWith('preg-')){
        setPreguntasEliminadas((eliminadas) => {
          if (eliminadas.some((item) => item.preguntaId === preguntaEliminada.id)) {
            return eliminadas;
          }

          return [
            ...eliminadas,
            {
              preguntaId: preguntaEliminada.id,
              quizXPreguntaId: preguntaEliminada.quizXPreguntaId,
            },
          ];
        });
          
      }
      setPreguntas((prev) =>
      prev.filter((pregunta) => pregunta.id !== id));
  }

  function updateOption(preguntaId: string, opcionId: string, texto: string) {
    setPreguntas((prev) => prev.map((pregunta) =>
      pregunta.id !== preguntaId ? pregunta : {
        ...pregunta,
        opciones: pregunta.opciones.map((opcion) => opcion.id === opcionId ? { ...opcion, texto } : opcion),
      },
    ));
  }

  function addOption(preguntaId: string) {
    setPreguntas((prev) => prev.map((pregunta) =>
      pregunta.id === preguntaId ? { ...pregunta, opciones: [...pregunta.opciones, emptyOpcion()] } : pregunta,
    ));
  }

  function deleteOption(preguntaId: string, opcionId: string) {
    setPreguntas((prev) => prev.map((pregunta) => {
      if (pregunta.id !== preguntaId || pregunta.opciones.length <= 2) return pregunta;
      return { ...pregunta, opciones: pregunta.opciones.filter((opcion) => opcion.id !== opcionId) };
    }));
  }

  function markCorrect(preguntaId: string, opcionId: string) {
    setPreguntas((prev) => prev.map((pregunta) =>
      pregunta.id !== preguntaId ? pregunta : {
        ...pregunta,
        opciones: pregunta.opciones.map((opcion) => ({ ...opcion, esCorrecta: opcion.id === opcionId })),
      },
    ));
  }
  
  async function guardarOpciones(
    idOriginalPregunta: string,
    preguntaIdBackend: string,
    opcionesActuales: Opcion[],
    esPreguntaNueva: boolean,
    signal: AbortSignal,
  ) {
    const opcionesOrdenadas = [...opcionesActuales];

    if (esPreguntaNueva) {
      for (const opcion of opcionesOrdenadas) {
        signal.throwIfAborted();
        await apiClient.post('/api/opciones', {
          id: crypto.randomUUID(),
          descripcion: opcion.texto.trim(),
          esCorrecta: opcion.esCorrecta,
          preguntaId: preguntaIdBackend,
        });
      }

      return;
    }

    const originales = opcionesOriginales[idOriginalPregunta] ?? [];

    const idsActuales = new Set(
      opcionesActuales
        .filter((opcion) => !opcion.id.startsWith('op-'))
        .map((opcion) => opcion.id),
    );

    const eliminadas = originales.filter(
      (opcion) => !idsActuales.has(opcion.id),
    );

    for (const opcion of eliminadas) {
      signal.throwIfAborted();
      await apiClient.delete(`/api/opciones/${opcion.id}`);
    }

    for (const opcion of opcionesOrdenadas) {
      if (opcion.id.startsWith('op-')) {
        signal.throwIfAborted();
        await apiClient.post('/api/opciones', {
          id: crypto.randomUUID(),
          descripcion: opcion.texto.trim(),
          esCorrecta: opcion.esCorrecta,
          preguntaId: preguntaIdBackend,
        });
      } else {
        signal.throwIfAborted();
        await apiClient.patch(`/api/opciones/${opcion.id}`, {
          descripcion: opcion.texto.trim(),
          esCorrecta: opcion.esCorrecta,
          preguntaId: preguntaIdBackend,
        });
      }
    }
  }

  function validate(): string | null {
    if (!titulo.trim()) return 'El quiz necesita un título.';
    if (!code) return 'No se pudo identificar el grupo del quiz.';

    if (!fechaApertura || !fechaCierre || !horaApertura || !horaCierre) {
      return 'Define la fecha y hora de apertura y de cierre.';
    }

    if (!periodoActivo) return 'No hay un periodo académico activo configurado.';

    if (fechaApertura < periodoActivo.fechaInicio || fechaApertura > periodoActivo.fechaFin) {
      return 'La fecha de apertura debe estar dentro del periodo académico activo.';
    }

    if (fechaCierre < periodoActivo.fechaInicio || fechaCierre > periodoActivo.fechaFin) {
      return 'La fecha de cierre debe estar dentro del periodo académico activo.';
    }

    const apertura = combinarFechaHora(fechaApertura, horaApertura);
    const cierre = combinarFechaHora(fechaCierre, horaCierre);
    if (!apertura || !cierre) return 'Define la fecha y hora de apertura y de cierre.';
    if (cierre <= apertura) return 'La fecha de cierre debe ser posterior a la de apertura.';

    if (preguntas.length === 0) return 'Agrega al menos una pregunta.';

    for (let i = 0; i < preguntas.length; i += 1) {
      const pregunta = preguntas[i];
      if (!pregunta.unidadId || !pregunta.temaId) {
        return `Selecciona unidad y tema en la pregunta ${i + 1}.`;
      }
      if (!pregunta.conceptoId) return `Selecciona el subtema de la pregunta ${i + 1}.`;
      if (!pregunta.enunciado.trim()) return `La pregunta ${i + 1} no tiene enunciado.`;
      if (pregunta.opciones.some((opcion) => !opcion.texto.trim())) {
        return `Todas las opciones de la pregunta ${i + 1} deben tener texto.`;
      }
      if (pregunta.opciones.filter((opcion) => opcion.esCorrecta).length !== 1) {
        return `La pregunta ${i + 1} solo puede tener una respuesta correcta.`;
      }
    }

    return null;
  }

  async function handleSubmit() {
      const mensaje = validate();

      if (mensaje) {
        setError(mensaje);
        return;
      }

      if (guardadoControllerRef.current) return;
      setError(null);

      const controller = new AbortController();
      guardadoControllerRef.current = controller;
      const { signal } = controller;
      setGuardando(true);
      setAvanceGuardado({ actual: 0, total: preguntas.length });

      let createdQuizId: string | null = null;
      // Id del quiz nuevo aun antes de que responda el servidor, para limpiarlo si se cancela.
      let quizNuevoId: string | null = null;
      // Preguntas ya creadas en el banco del grupo; si algo falla antes de
      // vincularlas, borrar el quiz no las alcanza y hay que borrarlas aparte.
      const preguntasCreadas: string[] = [];
      try {
        const inicio = combinarFechaHora(fechaApertura, horaApertura);
        const fin = combinarFechaHora(fechaCierre, horaCierre);

        if (!inicio || !fin) {
          setError('Las fechas del quiz son inválidas.');
          return;
        }

        const payloadQuiz = {
          id: esEdicion && quizId ? quizId : crypto.randomUUID(),
          nombre: titulo.trim(),
          fechaInicio: inicio.toISOString(),
          fechaFinalizacion: fin.toISOString(),
          grupoId: code,
        };
        if (!esEdicion) quizNuevoId = payloadQuiz.id;

        signal.throwIfAborted();

        const quizResponse = esEdicion && quizId
          ? await apiClient.patch(`/api/quizzes/${quizId}`, payloadQuiz)
          : await apiClient.post('/api/quizzes', payloadQuiz);

        createdQuizId = (quizResponse.data as { id?: string }).id ?? quizId ?? payloadQuiz.id;

        if (!esEdicion) {
          for (const pregunta of preguntas) {
            const preguntaId = crypto.randomUUID();

            signal.throwIfAborted();

            await apiClient.post('/api/preguntas', {
              id: preguntaId,
              descripcion: pregunta.enunciado.trim(),
              conceptoId: pregunta.conceptoId,
              grupoId: code,
            });

            preguntasCreadas.push(preguntaId);

            signal.throwIfAborted();

            await apiClient.post('/api/quiz-x-pregunta', {
              id: crypto.randomUUID(),
              quizId: createdQuizId,
              preguntaId,
            });

            await guardarOpciones(
              pregunta.id,
              preguntaId,
              pregunta.opciones,
              true,
              signal,
            );
            setAvanceGuardado((actual) => ({ ...actual, actual: actual.actual + 1 }));
          }
        } else {
            for (const pregunta of preguntas) {
              const esPreguntaNueva = pregunta.id.startsWith('preg-');

              let preguntaId = pregunta.id;

              if (esPreguntaNueva) {
                preguntaId = crypto.randomUUID();

                signal.throwIfAborted();

                await apiClient.post('/api/preguntas', {
                  id: preguntaId,
                  descripcion: pregunta.enunciado.trim(),
                  conceptoId: pregunta.conceptoId,
                  grupoId: code,
                });

                preguntasCreadas.push(preguntaId);

                signal.throwIfAborted();

                await apiClient.post('/api/quiz-x-pregunta', {
                  id: crypto.randomUUID(),
                  quizId: createdQuizId,
                  preguntaId,
                });
              } else {
                signal.throwIfAborted();
                await apiClient.patch(`/api/preguntas/${pregunta.id}`, {
                  descripcion: pregunta.enunciado.trim(),
                  conceptoId: pregunta.conceptoId,
                  grupoId: code,
                });
              }

              await guardarOpciones(
                pregunta.id,
                preguntaId,
                pregunta.opciones,
                esPreguntaNueva,
                signal,
              );
              setAvanceGuardado((actual) => ({ ...actual, actual: actual.actual + 1 }));
            }

            for (const preguntaEliminada of preguntasEliminadas) {
              if (preguntaEliminada.quizXPreguntaId) {
                signal.throwIfAborted();
                await apiClient.delete(`/api/quiz-x-pregunta/${preguntaEliminada.quizXPreguntaId}`);
              }

              signal.throwIfAborted();

              await apiClient.delete(`/api/preguntas/${preguntaEliminada.preguntaId}`);
            }
        }
        

        navigate(`/grupos/${code}`, {state: {
          toast:{
            mensaje: esEdicion ? 'Quiz actualizado correctamente.' : 'Quiz creado correctamente.',
            tipo: 'exito',
          } satisfies ToastData,
        }, });

     } catch (requestError) {
        /** Borra el quiz nuevo y sus preguntas; devuelve false si algo no se pudo borrar. */
        const limpiarQuizNuevo = async (): Promise<boolean> => {
          let limpio = true;
          const borrar = async (url: string) => {
            try {
              await apiClient.delete(url);
            } catch (cleanupError) {
              // 404: ya no existe (p. ej. la pregunta se borró junto con el quiz).
              if (axios.isAxiosError(cleanupError) && cleanupError.response?.status === 404) return;
              console.error('Error cleaning incomplete quiz:', cleanupError);
              limpio = false;
            }
          };
          const quizALimpiar = createdQuizId ?? quizNuevoId;
          if (quizALimpiar) await borrar(`/api/quizzes/${quizALimpiar}`);
          for (const preguntaId of preguntasCreadas) {
            await borrar(`/api/preguntas/${preguntaId}`);
          }
          return limpio;
        };

        if (signal.aborted) {
          // El docente canceló: en un quiz nuevo se borra lo que alcanzó a crearse.
          let mensajeCancelado = esEdicion
            ? 'Guardado cancelado. Algunos cambios pudieron aplicarse; revisa el quiz antes de salir.'
            : 'Guardado cancelado. No se creó el quiz.';
          if (!esEdicion && !(await limpiarQuizNuevo())) {
            mensajeCancelado = 'Guardado cancelado, pero no se pudo limpiar el quiz incompleto.';
          }
          setToast({ mensaje: mensajeCancelado, tipo: 'advertencia' });
          return;
        }
        console.error('Error saving quiz:', requestError);

        let mensaje =
          'Ocurrió un error al guardar el quiz. Intenta nuevamente más tarde.';

        if (axios.isAxiosError(requestError)) {
          mensaje =
            requestError.response?.data?.message
            || requestError.response?.data?.error
            || requestError.response?.data?.detail
            || mensaje;
        }

        if (!esEdicion && !(await limpiarQuizNuevo())) {
          mensaje =
            'Ocurrió un error al guardar el quiz y no se pudo limpiar el quiz incompleto.';
        }

        setToast({
          mensaje,
          tipo: 'error',
        });
      } finally {
        guardadoControllerRef.current = null;
        setGuardando(false);
        setCancelandoGuardado(false);
      }
  }

  /**
   * No aborta la petición en curso (el servidor la procesaría igual): la deja
   * terminar, se detiene antes de la siguiente y revierte lo que se creó.
   */
  function cancelarGuardado() {
    if (!guardadoControllerRef.current) return;
    setCancelandoGuardado(true);
    guardadoControllerRef.current.abort();
  }


  if (!code) {
    return <p className="qn-empty">No se pudo identificar el grupo del quiz.</p>;
  }

  if (!puedeGestionar) {
    return (
      <article className="qn-screen">
        <header className="qn-topbar">
          <button className="qn-icon-btn" onClick={toggleSidebar} aria-label="Mostrar u ocultar menú">
            <SidebarToggleIcon />
          </button>
          <span className="qn-topbar-title">Quizzes</span>
        </header>
        <article className="qn-body">
          <p className="qn-empty">No tienes permiso para crear o editar quizzes.</p>
        </article>
      </article>
    );
  }

  if (loading) {
    return (
      <article className="qn-screen">
        <header className="qn-topbar">
          <button className="qn-icon-btn" onClick={toggleSidebar} aria-label="Mostrar u ocultar menú">
            <SidebarToggleIcon />
          </button>
          <span className="qn-topbar-title">Docente</span>
        </header>
        <article className="qn-body">
          <p className="qn-empty">Cargando quiz...</p>
        </article>
      </article>
    );
  }

  return (
    <article className="qn-screen" aria-busy={guardando}>
      <header className="qn-topbar" inert={guardando}>
        <button className="qn-icon-btn" onClick={toggleSidebar} title="Mostrar u ocultar menú" aria-label="Mostrar u ocultar menú">
          <SidebarToggleIcon />
        </button>
        <span className="qn-topbar-title">Docente</span>
      </header>

      <article className="qn-body" inert={guardando}>
        <header className="qn-header">
          <h1 className="qn-title">{esEdicion ? 'Editar quiz' : 'Crear nuevo quiz'}</h1>
          <p className="qn-subtitle">Grupo {nombreGrupo || code}</p>
        </header>

        {error && (
          <div className="alert alert-danger d-flex align-items-start gap-2" role="alert">
            <i className="bi bi-exclamation-circle-fill mt-1"></i>
            <div>{error}</div>
          </div>
        )}

        <section className="qn-section">
          <label className="qn-field">
            <span className="qn-field-label">Título del quiz</span>
            <input
              className="qn-input"
              type="text"
              placeholder="Ej. Quiz 5: Identidades Recíprocas"
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                setError(null);
              }}
            />
          </label>

          <article>
            
          </article>
            <article className="qn-field-row">
              <label className="qn-field">
                <span className="qn-field-label">Fecha de apertura</span>
                <input
                  className="qn-input"
                  type="date"
                  value={fechaApertura}
                  min={periodoActivo?.fechaInicio ?? ''}
                  max={periodoActivo?.fechaFin ?? ''}
                  onChange={(e) => {
                    setFechaApertura(e.target.value)
                    setError(null);}}
                />
              </label>

              <label className="qn-field">
                <span className="qn-field-label">Hora de apertura</span>
                <input
                  className="qn-input"
                  type="time"
                  value={horaApertura}
                  onChange={(e) => {
                    setHoraApertura(e.target.value)
                    setError(null);}}
                />
              </label>
            </article>

            <article className="qn-field-row">
              <label className="qn-field">
                <span className="qn-field-label">Fecha de cierre</span>
                <input
                  className="qn-input"
                  type="date"
                  value={fechaCierre}
                  min={periodoActivo?.fechaInicio ?? ''}
                  max={periodoActivo?.fechaFin ?? ''}
                  onChange={(e) => {
                    setFechaCierre(e.target.value)
                  setError(null);}}
                />
              </label>

              <label className="qn-field">
                <span className="qn-field-label">Hora de cierre</span>
                <input
                  className="qn-input"
                  type="time"
                  value={horaCierre}
                  onChange={(e) => {
                    setHoraCierre(e.target.value)
                    setError(null);}}
                />
              </label>
            </article>

        </section>

        <section className="qn-section">
          <h2 className="qn-preguntas-title">Preguntas ({preguntas.length})</h2>

          <article className="qn-ai-generator">
            <label className="qn-field">
              <span className="qn-field-label">
                Describe el contenido o estilo del quiz
              </span>
              <textarea
                className="qn-input qn-ai-prompt"
                rows={3}
                value={quizPrompt}
                disabled={!hayConceptosConContenido}
                onChange={(event) => {
                  setQuizPrompt(event.target.value);
                  setOrientacionPrompt(null);
                }}
                placeholder="Ejemplo: Haz énfasis en algoritmos de búsqueda y dificultad intermedia."
              />
            </label>
            <button
              type="button"
              className="qn-btn-primary qn-ai-button"
              disabled={generandoPreguntas || !hayConceptosConContenido}
              onClick={() => void generarPreguntas()}
            >
              <i className={
                generandoPreguntas
                  ? 'bi bi-arrow-repeat me-2'
                  : 'bi bi-stars me-2'
              }></i>
              {generandoPreguntas
                ? 'Generando preguntas...'
                : 'Generar preguntas y respuestas'}
            </button>
            <QuizContenidoPool
              unidades={poolQuiz}
              seleccionados={subtemasQuiz}
              onChange={(ids) => {
                setSubtemasQuiz(ids);
                setOrientacionPrompt(null);
              }}
              disabled={generandoPreguntas}
            />
            {orientacionPrompt && (
              <div className="alert alert-info d-flex align-items-start gap-2 mb-0 qn-ai-orientacion" role="status">
                <i className="bi bi-info-circle-fill mt-1"></i>
                <div>{orientacionPrompt}</div>
              </div>
            )}
            <small className="qn-ai-legend">
              {hayConceptosConContenido
                ? 'Solo se generarán preguntas para subtemas que tengan contenido relacionado.'
                : 'Ningún subtemas de este grupo tiene contenido todavía. Agrega contenido a los subtemas del currículo para poder generar preguntas.'}
            </small>
          </article>

          {preguntas.map((pregunta, index) => {
            const unidadPregunta = pregunta.unidadId;
            const temaPregunta = pregunta.temaId;

            return (
              <article key={pregunta.id} className="qn-pregunta">
                <article className="qn-pregunta-top">
                  <span className="qn-pregunta-label">Pregunta {index + 1}</span>
                  <button type="button" className="qn-icon-danger" onClick={() => deleteQuestion(pregunta.id)} aria-label={`Eliminar pregunta ${index + 1}`}>
                    <i className="bi bi-trash"></i>
                  </button>
                </article>

                <article className="qn-field-row">
                    <label className="qn-field">
                      <span className="qn-field-label">Unidad</span>
                      <select className="qn-input" value={unidadPregunta} onChange={(e) => handleCambiarUnidadPregunta(pregunta.id, e.target.value)}>
                        <option value="">Selecciona una unidad</option>
                        {unidades.map((unidad) => (
                          <option key={unidad.id} value={unidad.id}>{etiquetaUnidad(unidad.nombre, unidad.numero)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="qn-field">
                      <span className="qn-field-label">Tema</span>
                      <select className="qn-input" value={temaPregunta} onChange={(e) => handleCambiarTemaPregunta(pregunta.id, e.target.value)} disabled={!unidadPregunta}>
                        <option value="">{unidadPregunta ? 'Selecciona un tema' : 'Primero elige una unidad'}</option>
                        {temasDeUnidad(unidadPregunta).map((tema) => (
                          <option key={tema.id} value={tema.id}>{etiquetaTema(tema.nombre, tema.numero, tema.numeroUnidad)}</option>
                        ))}
                      </select>
                    </label>
                </article>

                <label className="qn-field">
                  <span className="qn-field-label">Enunciado</span>
                  <input className="qn-input" type="text" placeholder="Escribe la pregunta..." value={pregunta.enunciado} onChange={(e) => updatePregunta(pregunta.id, { enunciado: e.target.value })} />
                </label>

                <label className="qn-field">
                  <span className="qn-field-label">Subtema relacionado</span>
                  <select className="qn-input" value={pregunta.conceptoId} onChange={(e) => updatePregunta(pregunta.id, { conceptoId: e.target.value })} disabled={!temaPregunta}>
                    <option value="">{temaPregunta ? 'Selecciona un subtema' : 'Elige unidad y tema primero'}</option>
                    {conceptosDeTema(temaPregunta).map((concepto) => (
                      <option key={concepto.id} value={concepto.id}>{concepto.nombre}</option>
                    ))}
                  </select>
                </label>

                <article className="qn-field">
                  <span className="qn-field-label">Opciones de respuesta — cada pregunta tiene una sola respuesta válida</span>
                  <small className="text-secondary d-block mb-2">
                    Las preguntas y sus opciones se muestran a cada alumno en un orden aleatorio.
                  </small>
                  {pregunta.opciones.map((opcion, opIndex) => (
                    <article key={opcion.id} className="qn-opcion-row">
                      <input className="qn-input qn-opcion-input" type="text" placeholder="Texto de la opción..." value={opcion.texto} onChange={(e) => updateOption(pregunta.id, opcion.id, e.target.value)} />
                      <label className="qn-correcta-label">
                        <input type="radio" name={`correcta-${pregunta.id}`} checked={opcion.esCorrecta} onChange={() => markCorrect(pregunta.id, opcion.id)} />
                        Correcta
                      </label>
                      {pregunta.opciones.length > 2 && (
                        <button type="button" className="qn-icon-danger" onClick={() => deleteOption(pregunta.id, opcion.id)} aria-label={`Eliminar opción ${opIndex + 1}`}>
                          <i className="bi bi-x-lg"></i>
                        </button>
                      )}
                    </article>
                  ))}
                  <button type="button" className="qn-add-link" onClick={() => addOption(pregunta.id)}>
                    + Agregar opción
                  </button>
                </article>
              </article>
            );
          })}

          <button type="button" className="qn-add-button" onClick={addQuestion}>
            <i className="bi bi-plus-lg"></i> Agregar pregunta
          </button>
        </section>

        <footer className="qn-footer">
          <button type="button" className="qn-btn-secondary" onClick={() => navigate(`/grupos/${code}`)}>
            Cancelar
          </button>
          <button
            type="button"
            className="qn-btn-primary"
            disabled={guardando}
            onClick={() => { void handleSubmit(); }}
          >
            {esEdicion ? 'Guardar Cambios' : 'Crear Quiz'}
          </button>
        </footer>
      </article>

      <TaskGeneratingOverlay
        visible={generandoPreguntas}
        title="Generando preguntas del quiz"
        subtitle={quizPolling.status?.progreso
          || 'Esto puede tardar unos minutos'}
        avance={quizPolling.status?.avance}
        onCancel={quizPolling.cancel}
      />
      <TaskGeneratingOverlay
        visible={guardando}
        title={cancelandoGuardado ? 'Cancelando guardado' : 'Guardando quiz'}
        subtitle={cancelandoGuardado
          ? 'Por favor espera, deshaciendo lo que ya se guardó.'
          : avanceGuardado.total > 0
          ? `Por favor espera. Guardando pregunta ${Math.min(avanceGuardado.actual + 1, avanceGuardado.total)} de ${avanceGuardado.total}.`
          : 'Por favor espera.'}
        onCancel={cancelandoGuardado ? undefined : cancelarGuardado}
      />
      <Toast toast={toast} onCerrar={cerrarToast}/>
    </article>
  );
}