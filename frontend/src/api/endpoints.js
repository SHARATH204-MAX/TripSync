import { apiDownload, apiRequest } from './client';

export const authApi = {
  login: (payload) =>
    apiRequest('/auth/login', { method: 'POST', body: payload, skipAuth: true }),
  register: (payload) =>
    apiRequest('/auth/register', { method: 'POST', body: payload, skipAuth: true }),
  changePassword: (payload) =>
    apiRequest('/auth/change-password', { method: 'PATCH', body: payload }),
};

export const tripsApi = {
  list: () => apiRequest('/api/trips'),
  get: (tripId) => apiRequest(`/api/trips/${tripId}`),
  create: (payload) => apiRequest('/api/trips', { method: 'POST', body: payload }),
  update: (tripId, payload) =>
    apiRequest(`/api/trips/${tripId}`, { method: 'PATCH', body: payload }),
  remove: (tripId) => apiRequest(`/api/trips/${tripId}`, { method: 'DELETE' }),
  getMembers: (tripId) => apiRequest(`/api/trips/${tripId}/members`),
  updateMemberRole: (tripId, userId, role) =>
    apiRequest(`/api/trips/${tripId}/members/${userId}/role`, {
      method: 'PATCH',
      body: { role },
    }),
  removeMember: (tripId, userId) =>
    apiRequest(`/api/trips/${tripId}/members/${userId}`, { method: 'DELETE' }),
};

export const itinerariesApi = {
  list: (tripId) => apiRequest(`/api/trips/${tripId}/itineraries`),
  get: (tripId, itineraryId) =>
    apiRequest(`/api/trips/${tripId}/itineraries/${itineraryId}`),
  create: (tripId, payload) =>
    apiRequest(`/api/trips/${tripId}/itineraries`, { method: 'POST', body: payload }),
  update: (tripId, itineraryId, payload) =>
    apiRequest(`/api/trips/${tripId}/itineraries/${itineraryId}`, {
      method: 'PUT',
      body: payload,
    }),
  remove: (tripId, itineraryId) =>
    apiRequest(`/api/trips/${tripId}/itineraries/${itineraryId}`, {
      method: 'DELETE',
    }),
  listActivities: (tripId, itineraryId) =>
    apiRequest(`/api/trips/${tripId}/itineraries/${itineraryId}/activities`),
  createActivity: (tripId, itineraryId, payload) =>
    apiRequest(`/api/trips/${tripId}/itineraries/${itineraryId}/activities`, {
      method: 'POST',
      body: payload,
    }),
  updateActivity: (tripId, itineraryId, activityId, payload) =>
    apiRequest(
      `/api/trips/${tripId}/itineraries/${itineraryId}/activities/${activityId}`,
      { method: 'PUT', body: payload }
    ),
  removeActivity: (tripId, itineraryId, activityId) =>
    apiRequest(
      `/api/trips/${tripId}/itineraries/${itineraryId}/activities/${activityId}`,
      { method: 'DELETE' }
    ),
};

export const expensesApi = {
  create: (tripId, payload) =>
    apiRequest(`/api/trips/${tripId}/expenses`, { method: 'POST', body: payload }),
  getBalances: (tripId) => apiRequest(`/api/trips/${tripId}/balances`),
  createSettlement: (tripId, payload) =>
    apiRequest(`/api/trips/${tripId}/settlements/settlements`, {
      method: 'POST',
      body: payload,
    }),
};

export const documentsApi = {
  list: (tripId) => apiRequest(`/api/trips/${tripId}/documents`),
  upload: (tripId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest(`/api/trips/${tripId}/documents`, {
      method: 'POST',
      body: formData,
    });
  },
  download: (tripId, documentId, filename) =>
    apiDownload(`/api/trips/${tripId}/documents/${documentId}/download`, filename),
  remove: (tripId, documentId) =>
    apiRequest(`/api/trips/${tripId}/documents/${documentId}`, { method: 'DELETE' }),
};

export const invitationsApi = {
  invite: (tripId, payload) =>
    apiRequest(`/api/trips/${tripId}/invitations`, { method: 'POST', body: payload }),
  accept: (tripId, token) =>
    apiRequest(
      `/api/trips/${tripId}/invitations/accept?token=${encodeURIComponent(token)}`,
      { method: 'POST' }
    ),
  reject: (tripId, token) =>
    apiRequest(
      `/api/trips/${tripId}/invitations/reject?token=${encodeURIComponent(token)}`,
      { method: 'POST' }
    ),
};

export const notificationsApi = {
  list: () => apiRequest('/api/notifications'),
  markAsRead: (notificationId) =>
    apiRequest(`/api/notifications/${notificationId}/read`, { method: 'PATCH' }),
};

export const adminUsersApi = {
  list: () => apiRequest('/api/admin/users'),
  get: (id) => apiRequest(`/api/admin/users/${id}`),
  update: (id, payload) =>
    apiRequest(`/api/admin/users/${id}`, { method: 'PATCH', body: payload }),
  updateStatus: (id, status) =>
    apiRequest(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: { status },
    }),
  resetPassword: (id, newPassword) =>
    apiRequest(`/api/admin/users/${id}/reset-password`, {
      method: 'PATCH',
      body: { newPassword },
    }),
  remove: (id) => apiRequest(`/api/admin/users/${id}`, { method: 'DELETE' }),
};
