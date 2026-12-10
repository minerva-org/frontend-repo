import { useState, type FormEvent, type KeyboardEvent } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  askMetricsAssistant,
  type MetricsAssistantEnfoque,
  type MetricsAssistantMessage,
  type MetricsAssistantScope,
} from '../../services/metricsAssistantService';
import { sugerenciasMinerva, textosMinerva } from '../../utils/minervaSugerencias';
import '../../styles/MinervaMetricsAssistant.css';
import { useSidebarOpcional } from '../../context/SidebarContext';

interface MinervaMetricsAssistantProps {
  scope: MetricsAssistantScope;
  entityId?: string;
  /** Enfoque por defecto de la pantalla (análisis si no se indica). */
  enfoque?: MetricsAssistantEnfoque;
  /** Oculta el botón y el panel sin perder la conversación (p. ej. con el canvas abierto). */
  oculto?: boolean;
}

function OwlLogo() {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Minerva">
      <path d="M12 18 24 8l8 6 8-6 12 10v23c0 12-9 20-20 20S12 53 12 41V18Z"
        fill="currentColor" />
      <circle cx="24" cy="29" r="9" fill="#fff" />
      <circle cx="40" cy="29" r="9" fill="#fff" />
      <g className="owl-pupilas">
        <circle cx="25" cy="29" r="3.2" fill="#17324d" />
        <circle cx="39" cy="29" r="3.2" fill="#17324d" />
      </g>
      {/* Ojos cerrados y felices (^ ^): solo se ven al pasar el cursor por el botón. */}
      <g className="owl-ojos-felices" fill="none" stroke="#17324d" strokeWidth="2.8" strokeLinecap="round">
        <path d="M19.5 31.5q4.5-6 9 0" />
        <path d="M35.5 31.5q4.5-6 9 0" />
      </g>
      <path d="m27 39 5-5 5 5-5 5-5-5Z" fill="#f0b44d" />
    </svg>
  );
}

export default function MinervaMetricsAssistant({
  scope,
  entityId,
  enfoque = 'ANALISIS',
  oculto = false,
}: MinervaMetricsAssistantProps) {
  const textos = textosMinerva(enfoque);
  const [open, setOpen] = useState(false);
  // En celular el sidebar se abre encima de la pantalla: el widget estorba.
  const sidebarMovilAbierto = useSidebarOpcional()?.mobileOpen ?? false;
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<MetricsAssistantMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function send(value: string) {
    const content = value.trim();
    if (!content || sending) return;

    setPrompt('');
    setError('');
    setSending(true);
    const previousMessages = messages.slice(-10);
    setMessages((current) => [
      ...current,
      { role: 'user', content },
    ]);

    try {
      const response = await askMetricsAssistant(
        scope,
        entityId,
        content,
        previousMessages,
        enfoque,
      );
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: response.answer },
      ]);
    } catch {
      setError('Minerva no pudo responder. Intenta nuevamente.');
    } finally {
      setSending(false);
    }
  }

  /** Enter envía, Shift+Enter hace salto de línea (y no se interrumpe un IME a medio escribir). */
  function enviarConEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!sending && prompt.trim()) void send(prompt);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(prompt);
  }

  // Sigue montado para conservar el historial; solo deja de pintarse.
  if (oculto) return null;

  // Con el sidebar de celular abierto el widget se desliza fuera por la derecha
  // (y vuelve al cerrarlo); mientras está fuera no se puede enfocar ni leer.
  const fuera = sidebarMovilAbierto ? ' is-fuera' : '';

  return (
    <>
      {!open && (
        // Invitación visual; el botón redondo ya tiene su etiqueta accesible.
        <button
          type="button"
          className={`minerva-assistant-bubble${fuera}`}
          onClick={() => setOpen(true)}
          tabIndex={-1}
          aria-hidden="true"
        >
          ¡Pregúntame, profe!
        </button>
      )}

      <button
        type="button"
        className={`minerva-assistant-launcher${fuera}`}
        inert={sidebarMovilAbierto}
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Cerrar asistente Minerva' : 'Consultar a Minerva'}
        aria-expanded={open}
      >
        <OwlLogo />
      </button>

      {open && (
        <section
          className={`minerva-assistant-panel${fuera}`}
          inert={sidebarMovilAbierto}
          role="dialog"
          aria-modal="false"
          aria-label="Minerva, asistente de métricas"
        >
          <header className="minerva-assistant-header">
            <article className="d-flex align-items-center gap-2">
              <span className="minerva-assistant-logo"><OwlLogo /></span>
              <article>
                <strong>Minerva</strong>
                <small>{textos.subtitulo}</small>
              </article>
            </article>
            <button
              type="button"
              className="minerva-assistant-close"
              onClick={() => setOpen(false)}
              aria-label="Cerrar Minerva"
            >
              <i className="bi bi-x-lg" />
            </button>
          </header>

          <section className="minerva-assistant-body">
            {messages.length === 0 ? (
              <article className="minerva-assistant-empty">
                <p className="mb-2 fw-semibold">{textos.pregunta}</p>
                <p className="small text-secondary mb-3">
                  Solo usaré los datos de esta pantalla y este nivel.
                </p>
                <article className="d-flex flex-column gap-2">
                  {sugerenciasMinerva(scope, enfoque).map((suggestion) => (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm text-start"
                      key={suggestion}
                      onClick={() => void send(suggestion)}
                      disabled={sending}
                    >
                      {suggestion}
                    </button>
                  ))}
                </article>
              </article>
            ) : (
              <article className="minerva-assistant-messages">
                {messages.map((message, index) => (
                  <article
                    key={`${message.role}-${index}`}
                    className={`minerva-message minerva-message-${message.role}`}
                  >
                    {message.role === 'assistant' ? (
                      // react-markdown no interpreta HTML crudo y filtra URLs peligrosas.
                      <Markdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          a: ({ href, children }) => (
                            <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
                          ),
                          // Sin im\u00e1genes externas en el chat.
                          img: () => null,
                        }}
                      >
                        {message.content}
                      </Markdown>
                    ) : message.content.split('\n').map((line, lineIndex) => (
                      <p key={lineIndex}>{line || '\u00a0'}</p>
                    ))}
                  </article>
                ))}
              </article>
            )}

            {sending && (
              <p className="minerva-assistant-thinking" role="status">
                <span className="spinner-border spinner-border-sm me-2" />
                Analizando las métricas...
              </p>
            )}
            {error && <p className="alert alert-danger small mb-0">{error}</p>}
          </section>

          <form className="minerva-assistant-form" onSubmit={submit}>
            <textarea
              rows={2}
              maxLength={4000}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={enviarConEnter}
              placeholder="Pregunta sobre estas métricas..."
              aria-label="Mensaje para Minerva"
              disabled={sending}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={sending || !prompt.trim()}
              aria-label="Enviar pregunta"
            >
              <i className="bi bi-send" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
