<template>
  <el-container class="layout">
    <el-aside
      class="sidebar"
      :class="{ 'is-collapsed': collapsed }"
      :width="collapsed ? '64px' : '230px'"
    >
      <div class="logo" @click="$router.push('/dashboard')" style="cursor:pointer;">
        <span class="logo-mark">C</span>
        <span v-show="!collapsed" class="logo-text">CMS 管理台<small>CONTENT PLATFORM</small></span>
      </div>

      <el-menu
        class="sidebar-menu"
        :collapse="collapsed"
        :collapse-transition="false"
        background-color="transparent"
        text-color="#94a3b8"
        active-text-color="#ffffff"
        unique-opened
        router
        :default-active="activeMenu"
      >
        <template v-for="item in menus">
          <el-submenu v-if="item.children" :key="item.key" :index="item.key">
            <template slot="title">
              <i :class="item.icon"></i><span>{{ item.title }}</span>
            </template>
            <el-menu-item v-for="child in item.children" :key="child.path" :index="child.path">
              {{ child.title }}
            </el-menu-item>
          </el-submenu>
          <el-menu-item v-else :key="item.path" :index="item.path">
            <i :class="item.icon"></i><span slot="title">{{ item.title }}</span>
          </el-menu-item>
        </template>
      </el-menu>

      <div v-show="!collapsed" class="sidebar-foot">v0.1.0 · Content CMS</div>
    </el-aside>

    <el-container direction="vertical">
      <el-header class="navbar" height="60px">
        <div class="navbar-left">
          <span class="icon-btn" @click="toggleCollapsed">
            <i :class="collapsed ? 'el-icon-s-unfold' : 'el-icon-s-fold'"></i>
          </span>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-for="item in breadcrumbs" :key="item">{{ item }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="navbar-right">
          <span class="icon-btn" @click="refreshPage"><i class="el-icon-refresh"></i></span>
          <el-badge :value="0" :hidden="true">
            <span class="icon-btn" @click="$message.info('暂无新的系统通知')"><i class="el-icon-bell"></i></span>
          </el-badge>
          <div class="divider-v"></div>
          <el-dropdown trigger="click" @command="handleUserCommand">
            <div class="user-box">
              <div class="avatar">{{ avatarText }}</div>
              <div>
                <div class="user-name">{{ user.nickname || user.username }}</div>
                <div class="user-role">{{ user.username }}</div>
              </div>
              <i class="el-icon-arrow-down" style="color:#94a3b8;font-size:12px;"></i>
            </div>
            <el-dropdown-menu slot="dropdown">
              <el-dropdown-item command="password">修改密码</el-dropdown-item>
              <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="main">
        <transition name="fade" mode="out-in">
          <router-view :key="$route.fullPath" />
        </transition>
      </el-main>
    </el-container>

    <el-dialog
      :title="forcedChange ? '首次登录请修改密码' : '修改密码'"
      :visible.sync="passwordDialog"
      width="460px"
      :close-on-click-modal="false"
      :close-on-press-escape="!forcedChange"
      :show-close="!forcedChange"
      append-to-body
    >
      <el-alert
        v-if="forcedChange"
        title="为了账号安全，请先修改初始密码后再继续使用系统。"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom:16px;"
      />
      <el-form ref="passwordForm" :model="passwordForm" :rules="passwordRules" label-width="86px">
        <el-form-item label="原密码" prop="oldPassword">
          <el-input v-model="passwordForm.oldPassword" type="password" show-password placeholder="请输入当前密码" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="passwordForm.newPassword" type="password" show-password placeholder="至少 8 位，含字母和数字" />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input v-model="passwordForm.confirmPassword" type="password" show-password placeholder="再次输入新密码" />
        </el-form-item>
      </el-form>
      <span slot="footer">
        <el-button v-if="!forcedChange" @click="passwordDialog = false">取消</el-button>
        <el-button type="primary" :loading="passwordLoading" @click="submitPassword">确认修改</el-button>
      </span>
    </el-dialog>
  </el-container>
</template>

<script>
export default {
  name: 'BasicLayout',
  data() {
    const validateConfirm = (rule, value, callback) => {
      if (!value) return callback(new Error('请再次输入新密码'));
      if (value !== this.passwordForm.newPassword) return callback(new Error('两次输入的密码不一致'));
      return callback();
    };
    return {
      passwordDialog: false,
      passwordLoading: false,
      passwordForm: { oldPassword: '', newPassword: '', confirmPassword: '' },
      passwordRules: {
        oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
        newPassword: [
          { required: true, message: '请输入新密码', trigger: 'blur' },
          { pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/, message: '至少 8 位且包含字母和数字', trigger: 'blur' },
        ],
        confirmPassword: [{ validator: validateConfirm, trigger: 'blur' }],
      },
    };
  },
  computed: {
    collapsed() {
      return this.$store.state.app.collapsed;
    },
    user() {
      return this.$store.getters['user/user'] || {};
    },
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    forcedChange() {
      return Boolean(this.user.mustChangePassword);
    },
    avatarText() {
      const name = this.user.nickname || this.user.username || 'U';
      return String(name).slice(0, 1);
    },
    activeMenu() {
      const path = this.$route.path;
      if (path.startsWith('/articles')) return '/articles';
      return path;
    },
    breadcrumbs() {
      return this.$route.matched
        .filter((r) => r.meta && r.meta.title && r.path !== '/')
        .map((r) => r.meta.title);
    },
    menus() {
      const root = this.$router.options.routes.find((r) => r.path === '/');
      if (!root) return [];
      const can = (perm) => !perm || this.perms.includes('*') || this.perms.includes(perm);
      const items = root.children
        .filter((r) => r.meta && !r.meta.hidden && can(r.meta.perm))
        .sort((a, b) => (a.meta.sort || 0) - (b.meta.sort || 0));

      const groupMeta = {
        content: { title: '内容管理', icon: 'el-icon-document', sort: 1 },
        system: { title: '系统管理', icon: 'el-icon-setting', sort: 3 },
      };
      const top = [];
      const groups = {};
      items.forEach((route) => {
        const node = {
          title: route.meta.title,
          icon: route.meta.icon,
          path: `/${route.path}`,
          sort: route.meta.sort || 0,
        };
        if (route.meta.group) {
          const meta = groupMeta[route.meta.group] || { title: route.meta.group, sort: 99 };
          groups[route.meta.group] = groups[route.meta.group] || {
            key: `group-${route.meta.group}`,
            title: meta.title,
            icon: meta.icon,
            sort: meta.sort,
            children: [],
          };
          groups[route.meta.group].children.push(node);
        } else {
          top.push(node);
        }
      });
      const nodes = [...top, ...Object.values(groups)];
      nodes.sort((a, b) => a.sort - b.sort);
      nodes.forEach((n) => n.children && n.children.sort((a, b) => a.sort - b.sort));
      return nodes;
    },
  },
  watch: {
    forcedChange: {
      immediate: true,
      handler(val) {
        if (val) {
          this.passwordForm = { oldPassword: '', newPassword: '', confirmPassword: '' };
          this.passwordDialog = true;
        }
      },
    },
  },
  methods: {
    toggleCollapsed() {
      this.$store.commit('app/TOGGLE_COLLAPSED');
    },
    refreshPage() {
      const current = this.$route;
      this.$router.replace({ path: current.path, query: { ...current.query, _t: Date.now() } }).catch(() => {});
    },
    async handleUserCommand(command) {
      if (command === 'password') {
        this.passwordForm = { oldPassword: '', newPassword: '', confirmPassword: '' };
        this.passwordDialog = true;
      } else if (command === 'logout') {
        try {
          await this.$confirm('确定要退出当前账号吗？', '退出登录', {
            confirmButtonText: '退出',
            cancelButtonText: '取消',
            type: 'warning',
          });
          await this.$store.dispatch('user/logout');
          this.$router.replace('/login');
        } catch {
          // 用户取消
        }
      }
    },
    submitPassword() {
      this.$refs.passwordForm.validate(async (valid) => {
        if (!valid) return;
        this.passwordLoading = true;
        try {
          await this.$store.dispatch('user/changePassword', {
            oldPassword: this.passwordForm.oldPassword,
            newPassword: this.passwordForm.newPassword,
          });
          this.$message.success('密码已修改');
          this.passwordDialog = false;
        } catch {
          // 错误提示由拦截器处理
        } finally {
          this.passwordLoading = false;
        }
      });
    },
  },
};
</script>