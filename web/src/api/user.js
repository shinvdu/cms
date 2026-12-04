import http from './http';

export const list = (params) => http.get('/users', { params });
export const create = (data) => http.post('/users', data);
export const update = (id, data) => http.put(`/users/${id}`, data);
export const setStatus = (id, status) => http.put(`/users/${id}/status`, { status });
export const resetPassword = (id, password) => http.put(`/users/${id}/password`, { password });
export const roleOptions = () => http.get('/users/roles/options');

export default { list, create, update, setStatus, resetPassword, roleOptions };