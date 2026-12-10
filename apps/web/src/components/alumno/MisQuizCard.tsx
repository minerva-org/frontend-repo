const MIN = 60_000;

const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

import type { MisQuizCardProps } from '../../types/AlumnoTypes.ts';

function formatFecha(ts: number): string {
  const d = new Date(ts);
  const h = d.getHours();
  const h12 = h % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${DIAS_SEMANA[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}, ${h12}:${min} ${h < 12 ? 'a.m.' : 'p.m.'}`;
}

function formatRestante(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / MIN));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  return d > 0 ? `${d} d ${h} h` : `${h} h ${m} min`;
}

export default function MisQuizCard({
  id,
  titulo,
  grupoCode,
  grupoNombre,
  abre,
  cierra,
  activo,
  pasado = false,
  ahora,
  onOpenGroup,
  onStartQuiz,
  intento,
}: MisQuizCardProps) {
  return (
    <article className={`al-card ${activo && !pasado ? 'al-card-activo' : ''} ${pasado ? 'al-card-pasado' : ''}`}>
      <article className="al-card-top">
        <span className={`al-status ${pasado ? 'al-status-pasado' : activo ? 'al-status-activo' : 'al-status-proximo'}`}>
          {activo && !pasado && <i className="bi bi-circle-fill"></i>}
          {pasado ? 'CERRADO' : activo ? 'ACTIVO' : 'PRÓXIMO'}
        </span>
        <button type="button" className="al-group-link" onClick={() => onOpenGroup(grupoCode)}>
          {grupoNombre} →
        </button>
      </article>

      <h3 className="al-card-title">{titulo}</h3>

      <p className="al-card-meta">
        {pasado
          ? `Cerró el ${formatFecha(cierra)}`
          : activo
            ? `Cierra en ${formatRestante(cierra - ahora)} · ${formatFecha(cierra)}`
            : `Se habilita el ${formatFecha(abre)}`}
      </p>

      {pasado ? (
        // Un intento sin enviar se cierra al abrirlo y muestra sus resultados.
        <button
          className={`al-btn ${intento ? 'al-btn-primary' : ''}`}
          disabled={!intento}
          onClick={() => onStartQuiz(grupoCode, id)}>
          {intento ? 'Ver resultados' : 'No respondido'}
        </button>
      ) : (
        <button
          className={`al-btn ${activo || intento?.finalizado ? 'al-btn-primary' : ''}`}
          disabled={!activo && !intento?.finalizado}
          onClick={() => onStartQuiz(grupoCode, id)}>
          {intento?.finalizado
            ? 'Ver resultados'
            : !activo
              ? 'Aún no disponible'
              : intento
                ? 'Continuar'
                : 'Iniciar quiz'}
        </button>
      )}
    </article>
  );
}