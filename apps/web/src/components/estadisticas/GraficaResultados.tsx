
import { useEffect, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  type ChartOptions,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import LeyendaGrafica from './LeyendaGrafica';

ChartJS.register(ArcElement, Tooltip, Legend);

interface GraficaResultadosProps {
  aprobados: number;
  reprobados: number;
  sinResponder?: number;
}

interface TooltipInfo {
  visible: boolean;
  label: string;
  valor: number;
  porcentaje: string;
  color: string;
}

export default function GraficaResultados({
  aprobados,
  reprobados,
  sinResponder = 0,
}: GraficaResultadosProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [cursor, setCursor] = useState({ x: 0, y: 0 });

  const [tooltipInfo, setTooltipInfo] = useState<TooltipInfo>({
    visible: false,
    label: '',
    valor: 0,
    porcentaje: '0.0',
    color: '#3f8d5f',
  });

  const [colores, setColores] = useState({
    aprobado: '#3f8d5f',
    reprobado: '#b9791f',
    pendiente: '#9ca9b4',
    texto: '#243c4c',
    borde: '#ffffff',
  });

  useEffect(() => {
    const estilos = getComputedStyle(document.documentElement);

    setColores({
      aprobado:
        estilos.getPropertyValue('--seige-exito').trim() || '#3f8d5f',
      reprobado:
        estilos.getPropertyValue('--seige-alerta').trim() || '#b9791f',
      pendiente:
        estilos.getPropertyValue('--ar-acero').trim() || '#9ca9b4',
      texto:
        estilos.getPropertyValue('--seige-texto').trim() || '#243c4c',
      borde:
        estilos.getPropertyValue('--seige-superficie').trim() || '#ffffff',
    });
  }, []);

  const total = aprobados + reprobados + sinResponder;

  const valores = sinResponder > 0
    ? [aprobados, reprobados, sinResponder]
    : [aprobados, reprobados];

  const etiquetas = sinResponder > 0
    ? ['Aprobados', 'Reprobados', 'No respondieron']
    : ['Aprobados', 'Reprobados'];

  const coloresGrafica = sinResponder > 0
    ? [colores.aprobado, colores.reprobado, colores.pendiente]
    : [colores.aprobado, colores.reprobado];

  const data = {
    labels: etiquetas,
    datasets: [
      {
        data: valores,
        backgroundColor: coloresGrafica,
        borderColor: colores.borde,
        borderWidth: 4,
        hoverOffset: 0,
      },
    ],
  };

  const options: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',

    onHover: (event, elementos, chart) => {
      if (
        elementos.length === 0 ||
        event.x == null ||
        event.y == null
      ) {
        setTooltipInfo((actual) =>
          actual.visible
            ? { ...actual, visible: false }
            : actual
        );
        return;
      }

      const wrapperRect = wrapperRef.current?.getBoundingClientRect();
      const canvasRect = chart.canvas.getBoundingClientRect();

      if (!wrapperRect) return;

      setCursor({
        x: canvasRect.left - wrapperRect.left + event.x,
        y: canvasRect.top - wrapperRect.top + event.y,
      });
    },

    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: colores.texto,
          padding: 20,
          usePointStyle: true,
        },
      },

      tooltip: {
        enabled: false,

        external: ({ tooltip }) => {
          if (
            tooltip.opacity === 0 ||
            !tooltip.dataPoints?.length
          ) {
            setTooltipInfo((actual) =>
              actual.visible
                ? { ...actual, visible: false }
                : actual
            );
            return;
          }

          const punto = tooltip.dataPoints[0];
          const valor = Number(punto.parsed);
          const indice = punto.dataIndex;

          const porcentaje = total > 0
            ? ((valor / total) * 100).toFixed(1)
            : '0.0';

          setTooltipInfo({
            visible: true,
            label: punto.label,
            valor,
            porcentaje,
            color: coloresGrafica[indice] ?? colores.aprobado,
          });
        },
      },
    },
  };

  return (
    <section
      className="card h-100 border rounded-3 shadow-sm"
      style={{
        backgroundColor: 'var(--seige-superficie)',
        borderColor: 'var(--seige-borde)',
      }}
    >
      <article className="card-body p-3">
        <h3
          className="h6 fw-bold mb-1"
          style={{ color: 'var(--ar-profundo)' }}
        >
          Resultados de evaluación
        </h3>

        <p
          className="small mb-3"
          style={{ color: 'var(--seige-texto-secundario)' }}
        >
          Distribución de los participantes por resultado.
        </p>

        <article
          ref={wrapperRef}
          className="position-relative w-100"
          style={{ height: '260px' }}
        >
          {total > 0 ? (
            <>
              <Doughnut data={data} options={options} />

              <article
                className="position-absolute top-0 start-0 w-100 d-flex flex-column align-items-center justify-content-center"
                style={{
                  height: 'calc(100% - 52px)',
                  pointerEvents: 'none',
                  zIndex: 2,
                }}
              >
                <span className="fw-bold lh-1"
                  style={{
                    fontSize: '1.75rem',
                    color: 'var(--ar-profundo)',
                  }}
                >
                  {total}
                </span>

                <span
                  className="small"
                  style={{
                    color: 'var(--seige-texto-secundario)',
                  }}
                >
                  Intentos
                </span>
              </article>

              {tooltipInfo.visible && (
                <article
                  className="position-absolute rounded-2 shadow px-2 py-2"
                  style={{
                    left: cursor.x + 12,
                    top: cursor.y + 12,
                    pointerEvents: 'none',
                    zIndex: 10,
                    backgroundColor: '#222',
                    color: '#fff',
                    minWidth: '130px',
                    maxWidth: '220px',
                    fontSize: '12px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <article className="fw-bold mb-1">
                    {tooltipInfo.label}
                  </article>

                  <article className="d-flex align-items-center gap-1">
                    <span
                      className="d-inline-block rounded-1 border border-2 border-white"
                      style={{
                        width: '12px',
                        height: '12px',
                        backgroundColor: tooltipInfo.color,
                        flexShrink: 0,
                      }}
                    />

                    <span>
                      {tooltipInfo.label}: {tooltipInfo.valor} ({tooltipInfo.porcentaje}%)
                    </span>
                  </article>
                </article>
              )}
            </>
          ) : (
            <article
              className="d-flex h-100 align-items-center justify-content-center small"
              style={{
                color: 'var(--seige-texto-secundario)',
              }}
            >
              No hay intentos registrados.
            </article>
          )}
        </article>

        <LeyendaGrafica
          items={[
            {
              color: colores.aprobado,
              label: 'Aprobados',
              description: 'Intentos con calificación igual o mayor a 70%.',
            },
            {
              color: colores.reprobado,
              label: 'Reprobados',
              description: 'Intentos con calificación menor a 70%.',
            },
            ...(sinResponder > 0
              ? [
                  {
                    color: colores.pendiente,
                    label: 'No respondieron',
                    description:
                      'Alumnos con intento asignado que no completaron el quiz.',
                  },
                ]
              : []),
          ]}
        />
      </article>
    </section>
  );
}
