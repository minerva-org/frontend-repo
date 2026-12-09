import { createPortal } from 'react-dom';

interface Props {
  open: boolean;
  fileName?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function CurriculoReplaceConfirm({
  open,
  fileName,
  onConfirm,
  onCancel,
}: Props) {
  if (!open) return null;

  return createPortal(
    <article
      className="modal show d-block"
      tabIndex={-1}
      role="presentation"
      onClick={onCancel}
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        // Por encima del editor de currículo, que usa capas hasta 4000.
        zIndex: 4100,
      }}
    >
      <article
        className="modal-dialog modal-dialog-centered"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="curriculo-replace-title"
        onClick={(event) => event.stopPropagation()}
      >
        <article className="modal-content border-0 shadow rounded-4 overflow-hidden">
          <header
            className="modal-header text-white border-0"
            style={{
              background:
                'linear-gradient(135deg, var(--ar-profundo), color-mix(in srgb, var(--ar-profundo) 60%, var(--ar-azul)))',
            }}
          >
            <article>
              <h5 className="modal-title fw-bold" id="curriculo-replace-title">
                Confirmar reemplazo
              </h5>
              {fileName && (
                <p className="mb-0 small opacity-75 text-break">{fileName}</p>
              )}
            </article>
          </header>

          <section className="modal-body py-4">
            <p className="mb-2">
              ¿Deseas generar la estructura con el nuevo plan de estudio?
            </p>
            <p className="mb-0 text-secondary small">
              Se reemplazará por completo el árbol actual, incluidos los cambios manuales.
            </p>
          </section>

          <footer className="modal-footer border-0 pt-0">
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={onCancel}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={onConfirm}
            >
              Reemplazar árbol
            </button>
          </footer>
        </article>
      </article>
    </article>,
    document.body,
  );
}
