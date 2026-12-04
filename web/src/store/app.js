const COLLAPSED_KEY = 'cms_sidebar_collapsed';

const state = {
  collapsed: localStorage.getItem(COLLAPSED_KEY) === '1',
  siteName: 'CMS 内容管理系统',
};

const mutations = {
  TOGGLE_COLLAPSED(s) {
    s.collapsed = !s.collapsed;
    localStorage.setItem(COLLAPSED_KEY, s.collapsed ? '1' : '0');
  },
  SET_SITE_NAME(s, name) {
    s.siteName = name || 'CMS 内容管理系统';
  },
};

export default {
  namespaced: true,
  state,
  mutations,
};