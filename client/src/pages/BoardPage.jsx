import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { DragDropContext } from '@hello-pangea/dnd';
import Navbar from '../components/Navbar';
import Column from '../components/Column';
import MemberList from '../components/MemberList';
import RoleBadge from '../components/RoleBadge';
import { fetchBoardById, clearActiveBoard, boardUpdatedFromSocket } from '../store/boardsSlice';
import {
  fetchBoardTasks,
  createTask,
  moveTask,
  deleteTask,
  clearTasks,
  taskCreatedFromSocket,
  taskUpdatedFromSocket,
  taskMovedFromSocket,
  taskDeletedFromSocket
} from '../store/tasksSlice';
import { joinBoardRoom, leaveBoardRoom, getSocket } from '../api/socket';

export default function BoardPage() {
  const { boardId } = useParams();
  const dispatch = useDispatch();
  const { activeBoard, activeRole } = useSelector((state) => state.boards);
  const { items: tasks } = useSelector((state) => state.tasks);
  const { token, user } = useSelector((state) => state.auth);

  const canEdit = activeRole === 'owner' || activeRole === 'editor';
  const isOwner = activeRole === 'owner';

  useEffect(() => {
    dispatch(fetchBoardById(boardId));
    dispatch(fetchBoardTasks(boardId));

    let joined = false;
    joinBoardRoom(boardId, token)
      .then(() => {
        joined = true;
      })
      .catch(() => {});

    const socket = getSocket();

    function handleCreated({ task }) {
      if (task.board === boardId || task.board?._id === boardId) dispatch(taskCreatedFromSocket(task));
    }
    function handleUpdated({ task }) {
      dispatch(taskUpdatedFromSocket(task));
    }
    function handleMoved({ task }) {
      dispatch(taskMovedFromSocket(task));
    }
    function handleDeleted({ taskId }) {
      dispatch(taskDeletedFromSocket(taskId));
    }
    function handleBoardChanged(board) {
      dispatch(boardUpdatedFromSocket(board));
    }

    socket.on('task:created', handleCreated);
    socket.on('task:updated', handleUpdated);
    socket.on('task:moved', handleMoved);
    socket.on('task:deleted', handleDeleted);

    return () => {
      socket.off('task:created', handleCreated);
      socket.off('task:updated', handleUpdated);
      socket.off('task:moved', handleMoved);
      socket.off('task:deleted', handleDeleted);
      if (joined) leaveBoardRoom(boardId);
      dispatch(clearActiveBoard());
      dispatch(clearTasks());
    };
  }, [boardId, token, dispatch]);

  const tasksByColumn = useMemo(() => {
    if (!activeBoard) return {};
    const grouped = {};
    activeBoard.columns.forEach((col) => {
      grouped[col._id] = tasks
        .filter((t) => String(t.columnId) === String(col._id))
        .sort((a, b) => a.order - b.order);
    });
    return grouped;
  }, [activeBoard, tasks]);

  function handleCreateTask(columnId, title) {
    dispatch(createTask({ boardId, columnId, title }));
  }

  function handleDeleteTask(taskId) {
    dispatch(deleteTask({ boardId, taskId }));
  }

  function handleDragEnd(result) {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    dispatch(
      moveTask({
        boardId,
        taskId: draggableId,
        columnId: destination.droppableId,
        order: destination.index
      })
    );
  }

  if (!activeBoard) {
    return (
      <div>
        <Navbar />
        <p className="p-8 text-sm text-slate-500">Loading board...</p>
      </div>
    );
  }

  return (
    <div>
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">{activeBoard.title}</h1>
              {activeRole && <RoleBadge role={activeRole} />}
            </div>
            {activeBoard.description && <p className="mt-1 text-sm text-slate-500">{activeBoard.description}</p>}
          </div>
        </div>

        <div className="flex gap-6">
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex flex-1 gap-4 overflow-x-auto pb-4">
              {activeBoard.columns
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((column) => (
                  <Column
                    key={column._id}
                    column={column}
                    tasks={tasksByColumn[column._id] || []}
                    canEdit={canEdit}
                    onCreateTask={handleCreateTask}
                    onDeleteTask={handleDeleteTask}
                  />
                ))}
            </div>
          </DragDropContext>

          <aside className="w-72 flex-shrink-0">
            <MemberList board={activeBoard} isOwner={isOwner} currentUserId={user?._id} />
          </aside>
        </div>
      </main>
    </div>
  );
}
