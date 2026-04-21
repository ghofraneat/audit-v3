// Stub for notifications.api.ts

import api from './index';

export const fetchnotifications = async () => {
  return await api.get('/notifications');
};
