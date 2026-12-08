import GroupIconButton from './GroupIconButton.tsx';

export interface GroupActionsMenuGroup {
  id: string;
  nombre: string;
}

interface GroupActionsMenuProps<T extends GroupActionsMenuGroup> {
  group: T;
  onView: (groupId: string) => void;
  onEdit?: (group: T) => void;
  onArchive?: (group: T) => void;
  onReactivate?: (groupId: string) => void;
  archived?: boolean;
}

export default function GroupActionsMenu<T extends GroupActionsMenuGroup>({
  group,
  onView,
  onEdit,
  onArchive,
  onReactivate,
  archived = false,
}: GroupActionsMenuProps<T>) {
  return (
    <article className="groups-action-menu" role="group" aria-label={`Acciones para ${group.nombre}`}>
      {archived ? (
        <GroupIconButton
          label="Reactivar"
          icon="bi-arrow-counterclockwise"
          onClick={() => onReactivate?.(group.id)}
        />
      ) : (
        <>
          <GroupIconButton label="Ver" icon="bi-eye" onClick={() => onView(group.id)} />
          <GroupIconButton label="Editar" icon="bi-pencil" variant="primary" onClick={() => onEdit?.(group)} />
          <GroupIconButton
            label="Archivar"
            icon="bi-archive"
            variant="danger"
            onClick={() => onArchive?.(group)}
          />
        </>
      )}
    </article>
  );
}
