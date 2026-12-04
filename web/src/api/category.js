import http from './http';

export const list = () => http.get('/categories');
export const create = (data) => http.post('/categories', data);
export const update = (id, data) => http.put(`/categories/${id}`, data);
export const remove = (id) => http.delete(`/categories/${id}`);

export default { list, create, update, remove };