import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosClient from '../api/axiosClient';

function extractErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

export const fetchBoardTasks = createAsyncThunk('tasks/fetchByBoard', async (boardId, { rejectWithValue }) => {
  try {
    const res = await axiosClient.get(`/boards/${boardId}/tasks`);
    return res.data.tasks;
  } catch (error) {
    return rejectWithValue(extractErrorMessage(error, 'Failed to load tasks'));
  }
});

export const createTask = createAsyncThunk(
  'tasks/create',
  async ({ boardId, ...payload }, { rejectWithValue }) => {
    try {
      const res = await axiosClient.post(`/boards/${boardId}/tasks`, payload);
      return res.data.task;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to create task'));
    }
  }
);

export const updateTask = createAsyncThunk(
  'tasks/update',
  async ({ boardId, taskId, updates }, { rejectWithValue }) => {
    try {
      const res = await axiosClient.patch(`/boards/${boardId}/tasks/${taskId}`, updates);
      return res.data.task;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to update task'));
    }
  }
);

export const moveTask = createAsyncThunk(
  'tasks/move',
  async ({ boardId, taskId, columnId, order }, { rejectWithValue }) => {
    try {
      const res = await axiosClient.patch(`/boards/${boardId}/tasks/${taskId}/move`, { columnId, order });
      return res.data.task;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to move task'));
    }
  }
);

export const deleteTask = createAsyncThunk(
  'tasks/delete',
  async ({ boardId, taskId }, { rejectWithValue }) => {
    try {
      await axiosClient.delete(`/boards/${boardId}/tasks/${taskId}`);
      return taskId;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to delete task'));
    }
  }
);

const initialState = {
  items: [],
  status: 'idle',
  error: null
};

function upsertTask(state, task) {
  const idx = state.items.findIndex((t) => t._id === task._id);
  if (idx !== -1) {
    state.items[idx] = task;
  } else {
    state.items.push(task);
  }
}

function removeTask(state, taskId) {
  state.items = state.items.filter((t) => t._id !== taskId);
}

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    clearTasks(state) {
      state.items = [];
    },
    taskCreatedFromSocket(state, action) {
      upsertTask(state, action.payload);
    },
    taskUpdatedFromSocket(state, action) {
      upsertTask(state, action.payload);
    },
    taskMovedFromSocket(state, action) {
      upsertTask(state, action.payload);
    },
    taskDeletedFromSocket(state, action) {
      removeTask(state, action.payload);
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBoardTasks.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchBoardTasks.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchBoardTasks.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createTask.fulfilled, (state, action) => {
        upsertTask(state, action.payload);
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        upsertTask(state, action.payload);
      })
      .addCase(moveTask.fulfilled, (state, action) => {
        upsertTask(state, action.payload);
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        removeTask(state, action.payload);
      });
  }
});

export const { clearTasks, taskCreatedFromSocket, taskUpdatedFromSocket, taskMovedFromSocket, taskDeletedFromSocket } =
  tasksSlice.actions;
export default tasksSlice.reducer;
