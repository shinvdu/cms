import http, { rawHttp } from './http';

export function login(data) {
  return http.post('/auth/login', data, { _skipAuthRefresh: true });
}

export function logout(refreshToken) {
  return http.post('/auth/logout', { refreshToken }, { _skipAuthRefresh: true });
}

export async function refresh(refreshToken) {
  const res = await rawHttp.post('/auth/refresh', { refreshToken });
  return res.data.data;
}

export function me() {
  return http.get('/auth/me');
}

export function changePassword(data) {
  return http.put('/auth/password', data);
}

export default { login, logout, refresh, me, changePassword };