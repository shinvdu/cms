import Vue from 'vue';
import ElementUI from 'element-ui';
import locale from 'element-ui/lib/locale/lang/zh-CN';
import 'element-ui/lib/theme-chalk/index.css';
import 'nprogress/nprogress.css';
import '@/styles/index.css';

import App from './App.vue';
import router from './router';
import store from './store';
import './directives/permission';

Vue.use(ElementUI, { locale, size: 'medium' });
Vue.config.productionTip = false;

new Vue({
  router,
  store,
  render: (h) => h(App),
}).$mount('#app');