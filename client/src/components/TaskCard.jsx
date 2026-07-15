import { Draggable } from '@hello-pangea/dnd';

const PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-rose-100 text-rose-700'
};

export default function TaskCard({ task, index, canEdit, onDelete }) {
  return (
    <Draggable draggableId={task._id} index={index} isDragDisabled={!canEdit}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`mb-2 rounded-md border border-slate-200 bg-white p-3 shadow-sm ${
            snapshot.isDragging ? 'ring-2 ring-brand-400' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium text-slate-800">{task.title}</p>
            {canEdit && (
              <button
                onClick={() => onDelete(task._id)}
                className="text-xs text-slate-400 hover:text-rose-500"
                aria-label="Delete task"
              >
                ✕
              </button>
            )}
          </div>
          {task.description && <p className="mt-1 text-xs text-slate-500">{task.description}</p>}
          <div className="mt-2 flex items-center justify-between">
            <span className={`rounded px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}>
              {task.priority}
            </span>
            {task.assignee?.name && (
              <span className="text-xs text-slate-500">{task.assignee.name}</span>
            )}
          </div>
        </div>
      )}
    </Draggable>
  );
}
