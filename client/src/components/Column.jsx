import { useState } from 'react';
import { Droppable } from '@hello-pangea/dnd';
import TaskCard from './TaskCard';

export default function Column({ column, tasks, canEdit, onCreateTask, onDeleteTask }) {
  const [title, setTitle] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateTask(column._id, title.trim());
    setTitle('');
  }

  return (
    <div className="flex w-72 flex-shrink-0 flex-col rounded-lg bg-slate-100 p-3">
      <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-slate-700">
        {column.name}
        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs">{tasks.length}</span>
      </h3>

      <Droppable droppableId={String(column._id)}>
        {(provided) => (
          <div ref={provided.innerRef} {...provided.droppableProps} className="min-h-[40px] flex-1">
            {tasks.map((task, index) => (
              <TaskCard key={task._id} task={task} index={index} canEdit={canEdit} onDelete={onDeleteTask} />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {canEdit && (
        <form onSubmit={handleSubmit} className="mt-2 flex gap-1">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task"
            className="w-full rounded border border-slate-300 px-2 py-1 text-sm focus:border-brand-400 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded bg-brand-600 px-2 py-1 text-sm font-medium text-white hover:bg-brand-700"
          >
            Add
          </button>
        </form>
      )}
    </div>
  );
}
