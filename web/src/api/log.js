import http from './http';

export const list = (params) => http.get('/logs', { params });

export default { list };