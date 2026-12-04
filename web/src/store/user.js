import {
  getToken, getRefreshToken, setTokens, clearTokens,
} from '@/utils/auth';
import authApi from '@/api/auth';

const state = {
  token: getToken(),
  refreshToken: getRefreshToken(),
  user: null,
  roles: [],
  permissions: [],
};

const getters = {
  token: (s) => s.token,
  refreshToken: (s) => s.refreshToken,
  user: (s) => s.user,
  roles: (s) => s.roles,
  perms: (s) => s.permissions,
  isLoggedIn: (s) => Boolean(s.token && s.user),
  mustChangePassword: (s) => Boolean(s.user && s.user.mustChangePassword),
};

const mutations = {
  SET_AUTH(s, { accessToken, refreshToken }) {
    s.token = accessToken;
    s.refreshToken = refreshToken;
    setTokens({ accessToken, refreshToken });
  },
  SET_PROFILE(s, profile) {
    s.user = profile;
    s.roles = profile.roles || [];
    s.permissions = profile.permissions || [];
  },
  CLEAR_AUTH(s) {
    s.token = '';
    s.refreshToken = '';
    s.user = null;
    s.roles = [];
    s.permissions = [];
    clearTokens();
  },
};

const actions = {
  async login({ commit, dispatch }, form) {
    const data = await authApi.login(form);
    commit('SET_AUTH', data);
    await dispatch('fetchMe');
    return data;
  },
  async fetchMe({ commit }) {
    const profile = await authApi.me();
    commit('SET_PROFILE', profile);
    return profile;
  },
  async refreshToken({ state, commit }) {
    if (!state.refreshToken) return false;
    try {
      const data = await authApi.refresh(state.refreshToken);
      commit('SET_AUTH', data);
      return true;
    } catch {
      return false;
    }
  },
  async logout({ state, commit }) {
    try {
      await authApi.logout(state.refreshToken);
    } catch {
      // 忽略退出接口异常，本地始终清理
    }
    commit('CLEAR_AUTH');
  },
  async changePassword({ dispatch }, payload) {
    await authApi.changePassword(payload);
    return dispatch('fetchMe');
  },
};

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions,
};