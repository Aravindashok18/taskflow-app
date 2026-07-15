import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { fetchMyBoards, createBoard } from '../store/boardsSlice';

export default function BoardsPage() {
  const dispatch = useDispatch();
  const { items, status } = useSelector((state) => state.boards);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    dispatch(fetchMyBoards());
  }, [dispatch]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim()) return;
    await dispatch(createBoard({ title: title.trim(), description }));
    setTitle('');
    setDescription('');
  }

  return (
    <div>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-800">Your boards</h1>

        <form onSubmit={handleCreate} className="mb-8 flex flex-col gap-2 sm:flex-row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New board title"
            className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Create board
          </button>
        </form>

        {status === 'loading' && <p className="text-sm text-slate-500">Loading boards...</p>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((board) => (
            <Link
              key={board._id}
              to={`/boards/${board._id}`}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
            >
              <h2 className="text-lg font-semibold text-slate-800">{board.title}</h2>
              {board.description && <p className="mt-1 text-sm text-slate-500">{board.description}</p>}
              <p className="mt-3 text-xs text-slate-400">Owner: {board.owner?.name}</p>
            </Link>
          ))}
        </div>

        {status === 'succeeded' && items.length === 0 && (
          <p className="text-sm text-slate-500">You don&apos;t have any boards yet. Create your first one above.</p>
        )}
      </main>
    </div>
  );
}
