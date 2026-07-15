import { useState } from 'react';
import { useDispatch } from 'react-redux';
import RoleBadge from './RoleBadge';
import { addBoardMember, removeBoardMember, updateMemberRole } from '../store/boardsSlice';

export default function MemberList({ board, isOwner }) {
  const dispatch = useDispatch();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('viewer');
  const [error, setError] = useState('');

  async function handleAddMember(e) {
    e.preventDefault();
    setError('');
    try {
      await dispatch(addBoardMember({ boardId: board._id, email, role })).unwrap();
      setEmail('');
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">Members</h3>
      <ul className="space-y-2">
        {board.members.map((member) => {
          const memberUser = member.user;
          const memberId = memberUser?._id || memberUser;
          return (
            <li key={memberId} className="flex items-center justify-between text-sm">
              <span className="text-slate-700">{memberUser?.name || memberUser?.email || memberId}</span>
              <div className="flex items-center gap-2">
                {isOwner && member.role !== 'owner' ? (
                  <>
                    <select
                      value={member.role}
                      onChange={(e) =>
                        dispatch(updateMemberRole({ boardId: board._id, userId: memberId, role: e.target.value }))
                      }
                      className="rounded border border-slate-300 text-xs"
                    >
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                    <button
                      onClick={() => dispatch(removeBoardMember({ boardId: board._id, userId: memberId }))}
                      className="text-xs text-rose-500 hover:underline"
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <RoleBadge role={member.role} />
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {isOwner && (
        <form onSubmit={handleAddMember} className="mt-4 flex flex-col gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@example.com"
            required
            className="rounded border border-slate-300 px-2 py-1 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded border border-slate-300 px-2 py-1 text-sm"
          >
            <option value="editor">editor</option>
            <option value="viewer">viewer</option>
          </select>
          <button
            type="submit"
            className="rounded bg-brand-600 px-2 py-1 text-sm font-medium text-white hover:bg-brand-700"
          >
            Invite member
          </button>
          {error && <p className="text-xs text-rose-500">{error}</p>}
        </form>
      )}
    </div>
  );
}
