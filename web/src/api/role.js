import http from './http';

export const list = () => http.get('/roles');
export const create = (data) => http.post('/roles', data);
export const update = (id, data) => http.put(`/roles/${id}`, data);
export const remove = (id) => http.delete(`/roles/${id}`);
export const permissions = () => http.get('/roles/permissions');

export default { list, create, update, remove, permissions };