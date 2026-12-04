import NProgress from 'nprogress';
import store from '@/store';

NProgress.configure({ showSpinner: false });

function firstAllowedPath(router, perms) {
  const can = (perm) => !perm || perms.includes('*') || perms.includes(perm);
  const root = router.options.routes.find((r) => r.path === '/');
  const candidates = (root ? root.children : [])
    .filter((r) => r.meta && !r.meta.hidden && can(r.meta.perm))
    .sort((a, b) => (a.meta.sort || 0) - (b.meta.sort || 0));
  return candidates.length ? `/${candidates[0].path}` : '/404';
}

export default function setupGuard(router) {
  router.beforeEach(async (to, from, next) => {
    NProgress.start();
    document.title = to.meta && to.meta.title ? `${to.meta.title} · CMS` : 'CMS 内容管理系统';

    const token = store.getters['user/token'];
    if (to.meta && to.meta.public) {
      if (token && to.path === '/login') return next('/dashboard');
      return next();
    }

    if (!token) {
      return next({ path: '/login', query: { redirect: to.fullPath } });
    }

    if (!store.getters['user/user']) {
      try {
        await store.dispatch('user/fetchMe');
      } catch {
        await store.dispatch('user/logout');
        return next({ path: '/login', query: { redirect: to.fullPath } });
      }
    }

    const perms = store.getters['user/perms'] || [];
    if (to.meta && to.meta.perm && !perms.includes('*') && !perms.includes(to.meta.perm)) {
      // 登录后的默认落地页固定为 /dashboard；无该权限时跳到第一个可访问页面。
      if (to.path === '/dashboard') return next(firstAllowedPath(router, perms));
      return next('/404');
    }
    return next();
  });

  router.afterEach(() => {
    NProgress.done();
  });
}