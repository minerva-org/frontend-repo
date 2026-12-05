interface GroupIconButtonProps {
  label: string;
  icon: string;
  variant?: 'default' | 'primary' | 'danger';
  onClick: () => void;
}

export default function GroupIconButton({
  label,
  icon,
  variant = 'default',
  onClick,
}: GroupIconButtonProps) {
  const variantClass = variant === 'default' ? '' : ` groups-icon-action-${variant === 'primary' ? 'edit' : 'danger'}`;
  return (
    <button
      type="button"
      className={`groups-icon-action${variantClass}`}
      title={label}
      aria-label={label}
      onClick={onClick}
    >
      <i className={`bi ${icon}`} aria-hidden="true"></i>
    </button>
  );
}
