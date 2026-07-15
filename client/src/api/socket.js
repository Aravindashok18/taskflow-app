import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket']
    });
  }
  return socket;
}

export function connectSocket() {
  const instance = getSocket();
  if (!instance.connected) {
    instance.connect();
  }
  return instance;
}

export function joinBoardRoom(boardId, token) {
  return new Promise((resolve, reject) => {
    const instance = connectSocket();
    instance.emit('join', { token, boardId }, (ack) => {
      if (ack && ack.ok) {
        resolve(ack);
      } else {
        reject(new Error(ack?.message || 'Failed to join board room'));
      }
    });
  });
}

export function leaveBoardRoom(boardId) {
  const instance = getSocket();
  instance.emit('leave', { boardId });
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
  }
}
