import http from './http';

export const list = (params) => http.get('/tags', { params });
export const create = (data) => http.post('/tags', data);
export const update = (id, data) => http.put(`/tags/${id}`, data);
export const remove = (id) => http.delete(`/tags/${id}`);

export default { list, create, update, remove };