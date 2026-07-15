import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosClient from '../api/axiosClient';

function extractErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

export const fetchMyBoards = createAsyncThunk('boards/fetchMine', async (_, { rejectWithValue }) => {
  try {
    const res = await axiosClient.get('/boards');
    return res.data.boards;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error, 'Failed to load boards'));
  }
});

export const fetchBoardById = createAsyncThunk('boards/fetchById', async (boardId, { rejectWithValue }) => {
  try {
    const res = await axiosClient.get(`/boards/${boardId}`);
    return res.data;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error, 'Failed to load board'));
  }
});

export const createBoard = createAsyncThunk('boards/create', async (payload, { rejectWithValue }) => {
  try {
    const res = await axiosClient.post('/boards', payload);
    return res.data.board;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error, 'Failed to create board'));
  }
});

export const updateBoard = createAsyncThunk('boards/update', async ({ boardId, updates }, { rejectWithValue }) => {
  try {
    const res = await axiosClient.patch(`/boards/${boardId}`, updates);
    return res.data.board;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error, 'Failed to update board'));
  }
});

export const deleteBoard = createAsyncThunk('boards/delete', async (boardId, { rejectWithValue }) => {
  try {
    await axiosClient.delete(`/boards/${boardId}`);
    return boardId;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error, 'Failed to delete board'));
  }
});

export const addBoardMember = createAsyncThunk(
  'boards/addMember',
  async ({ boardId, email, role }, { rejectWithValue }) => {
    try {
      const res = await axiosClient.post(`/boards/${boardId}/members`, { email, role });
      return res.data.board;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to add member'));
    }
  }
);

export const removeBoardMember = createAsyncThunk(
  'boards/removeMember',
  async ({ boardId, userId }, { rejectWithValue }) => {
    try {
      const res = await axiosClient.delete(`/boards/${boardId}/members/${userId}`);
      return res.data.board;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to remove member'));
    }
  }
);

export const updateMemberRole = createAsyncThunk(
  'boards/updateMemberRole',
  async ({ boardId, userId, role }, { rejectWithValue }) => {
    try {
      const res = await axiosClient.patch(`/boards/${boardId}/members/${userId}`, { role });
      return res.data.board;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to update member role'));
    }
  }
);

const initialState = {
  items: [],
  activeBoard: null,
  activeRole: null,
  status: 'idle',
  error: null
};

const boardsSlice = createSlice({
  name: 'boards',
  initialState,
  reducers: {
    clearActiveBoard(state) {
      state.activeBoard = null;
      state.activeRole = null;
    },
    boardUpdatedFromSocket(state, action) {
      if (state.activeBoard && state.activeBoard._id === action.payload._id) {
        state.activeBoard = action.payload;
      }
      const idx = state.items.findIndex((b) => b._id === action.payload._id);
      if (idx !== -1) state.items[idx] = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyBoards.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchMyBoards.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchMyBoards.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchBoardById.fulfilled, (state, action) => {
        state.activeBoard = action.payload.board;
        state.activeRole = action.payload.role;
      })
      .addCase(createBoard.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(updateBoard.fulfilled, (state, action) => {
        state.activeBoard = action.payload;
        const idx = state.items.findIndex((b) => b._id === action.payload._id);
        if (idx !== -1) state.items[idx] = action.payload;
      })
      .addCase(deleteBoard.fulfilled, (state, action) => {
        state.items = state.items.filter((b) => b._id !== action.payload);
        if (state.activeBoard?._id === action.payload) {
          state.activeBoard = null;
        }
      })
      .addCase(addBoardMember.fulfilled, (state, action) => {
        state.activeBoard = action.payload;
      })
      .addCase(removeBoardMember.fulfilled, (state, action) => {
        state.activeBoard = action.payload;
      })
      .addCase(updateMemberRole.fulfilled, (state, action) => {
        state.activeBoard = action.payload;
      });
  }
});

export const { clearActiveBoard, boardUpdatedFromSocket } = boardsSlice.actions;
export default boardsSlice.reducer;
