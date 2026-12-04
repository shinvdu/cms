import http from './http';

export const list = (params) => http.get('/articles', { params });
export const detail = (id) => http.get(`/articles/${id}`);
export const create = (data) => http.post('/articles', data);
export const update = (id, data) => http.put(`/articles/${id}`, data);
export const setStatus = (id, data) => http.put(`/articles/${id}/status`, data);
export const setTop = (id, isTop) => http.put(`/articles/${id}/top`, { isTop });
export const remove = (id) => http.delete(`/articles/${id}`);

export const publicList = (params) => http.get('/public/articles', { params });
export const publicDetail = (slug) => http.get(`/public/articles/${slug}`);

export default {
  list, detail, create, update, setStatus, setTop, remove, publicList, publicDetail,
};