import axios from 'axios';
import { Message } from 'element-ui';
import {
  getToken, getRefreshToken, setTokens, clearTokens,
} from '@/utils/auth';

const http = axios.create({ baseURL: '/api/v1', timeout: 20000 });
export const rawHttp = axios.create({ baseURL: '/api/v1', timeout: 20000 });

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshing = null;

async function refreshTokens() {
  if (!refreshing) {
    refreshing = (async () => {
      const token = getRefreshToken();
      if (!token) return false;
      try {
        const res = await rawHttp.post('/auth/refresh', { refreshToken: token });
        const data = res.data.data;
        setTokens(data);
        const { default: store } = await import('@/store');
        store.commit('user/SET_AUTH', data);
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

function extractMessage(error) {
  const payload = error.response && error.response.data;
  if (!payload) return '网络异常，请稍后重试';
  if (payload.data && typeof payload.data === 'object') {
    const first = Object.values(payload.data)[0];
    if (Array.isArray(first) && first.length) return first[0];
  }
  return payload.message || '请求失败';
}

http.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload && typeof payload === 'object' && 'code' in payload) return payload.data;
    return payload;
  },
  async (error) => {
    const { response, config } = error;
    const isAuthEndpoint = config && /\/auth\/(login|refresh)$/.test(config.url || '');

    if (response && response.status === 401 && config && !config._retried && !config._skipAuthRefresh && !isAuthEndpoint) {
      config._retried = true;
      const ok = await refreshTokens();
      if (ok) return http(config);
      clearTokens();
      const { default: store } = await import('@/store');
      store.commit('user/CLEAR_AUTH');
      Message.error('登录已过期，请重新登录');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }

    if (!(response && response.status === 401 && config && config._skipAuthRefresh)) {
      Message.error(extractMessage(error));
    }
    return Promise.reject(error);
  },
);

export default http;