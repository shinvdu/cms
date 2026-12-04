import http from './http';

export const stats = () => http.get('/dashboard/stats');

export default { stats };