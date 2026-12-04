import Vue from 'vue';
import store from '@/store';

function check(el, binding) {
  const perms = store.getters['user/perms'] || [];
  const required = binding.value;
  if (!required) return;
  const allowed = perms.includes('*') || perms.includes(required);
  if (!allowed && el.parentNode) el.parentNode.removeChild(el);
}

Vue.directive('perm', {
  inserted: check,
  componentUpdated: check,
});