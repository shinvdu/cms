const Layout = () => import('@/layouts/BasicLayout.vue');

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: Layout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: {
          title: '仪表盘', icon: 'el-icon-s-data', perm: 'dashboard:view', sort: 0,
        },
      },
      {
        path: 'articles',
        name: 'ArticleList',
        component: () => import('@/views/article/list.vue'),
        meta: {
          title: '文章管理', icon: 'el-icon-document', perm: 'article:list', group: 'content', sort: 1,
        },
      },
      {
        path: 'articles/create',
        name: 'ArticleCreate',
        component: () => import('@/views/article/edit.vue'),
        meta: {
          title: '新建文章', perm: 'article:create', hidden: true,
        },
      },
      {
        path: 'articles/:id/edit',
        name: 'ArticleEdit',
        component: () => import('@/views/article/edit.vue'),
        meta: {
          title: '编辑文章', perm: 'article:update', hidden: true,
        },
      },
      {
        path: 'categories',
        name: 'Category',
        component: () => import('@/views/category/index.vue'),
        meta: {
          title: '分类管理', icon: 'el-icon-folder', perm: 'category:list', group: 'content', sort: 2,
        },
      },
      {
        path: 'tags',
        name: 'Tag',
        component: () => import('@/views/tag/index.vue'),
        meta: {
          title: '标签管理', icon: 'el-icon-price-tag', perm: 'tag:list', group: 'content', sort: 3,
        },
      },
      {
        path: 'media',
        name: 'Media',
        component: () => import('@/views/media/index.vue'),
        meta: {
          title: '媒体库', icon: 'el-icon-picture-outline', perm: 'media:list', sort: 2,
        },
      },
      {
        path: 'system/users',
        name: 'User',
        component: () => import('@/views/system/user.vue'),
        meta: {
          title: '用户管理', icon: 'el-icon-user', perm: 'user:list', group: 'system', sort: 1,
        },
      },
      {
        path: 'system/roles',
        name: 'Role',
        component: () => import('@/views/system/role.vue'),
        meta: {
          title: '角色管理', icon: 'el-icon-s-check', perm: 'role:list', group: 'system', sort: 2,
        },
      },
      {
        path: 'system/settings',
        name: 'Setting',
        component: () => import('@/views/system/setting.vue'),
        meta: {
          title: '系统设置', icon: 'el-icon-setting', perm: 'setting:view', group: 'system', sort: 3,
        },
      },
      {
        path: 'system/logs',
        name: 'Log',
        component: () => import('@/views/system/log.vue'),
        meta: {
          title: '操作日志', icon: 'el-icon-tickets', perm: 'log:list', group: 'system', sort: 4,
        },
      },
    ],
  },
  {
    path: '/404',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { title: '404', public: true },
  },
  { path: '*', redirect: '/404' },
];

export default routes;