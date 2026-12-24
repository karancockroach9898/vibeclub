import { io } from 'socket.io-client';
import { API_URL, getToken } from './api';

export function createRoomSocket() {
  return io(API_URL, {
    auth: { token: getToken() },
    transports: ['websocket', 'polling'],
  });
}
