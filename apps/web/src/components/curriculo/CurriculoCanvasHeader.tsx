interface Props {
  title: string;
  subtitle?: string;
  dirty: boolean;
  onBack: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onEditMetadata?: () => void;
  saving?: boolean;
  /** Oculta Guardar y Descartar: el árbol solo se consulta. */
  readOnly?: boolean;
  /** Saca el encabezado del foco y de los clics mientras hay una tarea en curso. */
  inert?: boolean;
}

export default function CurriculoCanvasHeader({
  title,
  subtitle,
  dirty,
  onBack,
  onDiscard,
  onSave,
  onEditMetadata,
  saving = false,
  readOnly = false,
  inert = false,
}: Props) {
  return (
    <header className="curriculo-header" inert={inert}>
      <article className="curriculo-header-left">
        <button
          type="button"
          className="btn btn-outline-secondary curriculo-back"
          onClick={onBack}
          disabled={saving}
        >
          <i className="bi bi-arrow-left me-2" />
          Volver
        </button>
        <article>
          <strong>{title}</strong>
          {subtitle && (
            <small>
              {subtitle}
              {onEditMetadata && (
                <button
                  type="button"
                  className="curriculo-edit-metadata"
                  onClick={onEditMetadata}
                  disabled={saving}
                  aria-label="Editar nombre y clave"
                  title="Editar nombre y clave"
                >
                  <i className="bi bi-pencil-square" />
                </button>
              )}
            </small>
          )}
        </article>
      </article>
      {readOnly ? (
        <article className="curriculo-header-actions">
          <span className="text-secondary small fw-semibold">
            <i className="bi bi-eye me-1" />
            Solo lectura
          </span>
        </article>
      ) : (
      <article className="curriculo-header-actions">
        {dirty && (
          <span className="curriculo-dirty">Cambios sin guardar</span>
        )}
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={onDiscard}
          disabled={!dirty || saving}
        >
          Descartar
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onSave}
          disabled={!dirty || saving}
        >
          Guardar
        </button>
      </article>
      )}
    </header>
  );
}
