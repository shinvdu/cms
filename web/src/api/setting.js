import http from './http';

export const get = () => http.get('/settings');
export const update = (data) => http.put('/settings', data);

export default { get, update };