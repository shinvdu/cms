import Vue from 'vue';
import Router from 'vue-router';
import routes from './routes';
import setupGuard from './guard';

Vue.use(Router);

const router = new Router({
  mode: 'history',
  routes,
  scrollBehavior: () => ({ x: 0, y: 0 }),
});

setupGuard(router);

export default router;