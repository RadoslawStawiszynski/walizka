import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ReactNode } from 'react';
import { useT } from '../i18n';

interface HandleProps {
  attributes: Record<string, unknown>;
  listeners: Record<string, unknown> | undefined;
  setActivatorNodeRef: (el: HTMLElement | null) => void;
}

interface RowProps {
  id: string;
  className?: string;
  children: (handle: HandleProps, dragging: boolean) => ReactNode;
}

export function SortableRow({ id, className = '', children }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      className={`${className} ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {children({ attributes: attributes as unknown as Record<string, unknown>, listeners: listeners as Record<string, unknown> | undefined, setActivatorNodeRef }, isDragging)}
    </li>
  );
}

interface ListProps {
  ids: string[];
  /** Human name of an item for screen-reader announcements. */
  nameOf: (id: string) => string;
  onReorder: (activeId: string, overId: string) => void;
  children: ReactNode;
  className?: string;
}

/**
 * One sortable list. Pointer + keyboard sensors (Space to lift, arrows to move, Space to drop,
 * Escape to cancel) with localized live announcements. Buttons next to each row are a second,
 * non-drag alternative (WCAG 2.5.7 Dragging Movements).
 */
export function SortableList({ ids, nameOf, onReorder, children, className }: ListProps) {
  const { t } = useT();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const pos = (id: string | number | undefined) => ids.indexOf(String(id)) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) => t('dnd.pickup', { name: nameOf(String(active.id)) }),
    onDragOver: ({ active, over }) => (over ? t('dnd.over', { name: nameOf(String(active.id)), position: pos(over.id) }) : undefined),
    onDragEnd: ({ active, over }) => t('dnd.drop', { name: nameOf(String(active.id)), position: pos(over?.id ?? active.id) }),
    onDragCancel: ({ active }) => t('dnd.cancel', { name: nameOf(String(active.id)) }),
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onReorder(String(active.id), String(over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t('pack.hintDnd') } }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={className ?? 'list'}>{children}</ul>
      </SortableContext>
    </DndContext>
  );
}
