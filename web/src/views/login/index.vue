<template>
  <div class="login-page">
    <div class="brand">
      <div class="brand-inner">
        <div class="brand-logo"><span class="mark">C</span> CMS 内容管理系统</div>
        <h1>内容，从这里<br>开始生长</h1>
        <p class="brand-sub">一站式内容创作、审核与发布平台</p>
        <ul class="brand-points">
          <li><i class="el-icon-circle-check"></i> 富文本创作，灵活排版</li>
          <li><i class="el-icon-circle-check"></i> 权限精细到按钮级别</li>
          <li><i class="el-icon-circle-check"></i> 安全可靠的轻量化部署</li>
        </ul>
      </div>
      <div class="brand-foot">
        <span><b>Express 5</b> API</span><span class="sep"></span>
        <span><b>Vue 2.7</b> + Element UI</span><span class="sep"></span>
        <span><b>SQLite</b> WAL</span>
      </div>
    </div>

    <div class="panel">
      <div class="login-box">
        <h2>欢迎回来</h2>
        <p class="login-sub">登录以继续管理您的内容</p>

        <el-form ref="form" :model="form" :rules="rules" label-position="top" @submit.native.prevent="handleLogin">
          <el-form-item label="账号" prop="username">
            <el-input
              v-model="form.username"
              prefix-icon="el-icon-user"
              placeholder="请输入用户名"
              size="large"
            />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              prefix-icon="el-icon-lock"
              type="password"
              show-password
              placeholder="请输入密码"
              size="large"
              @keyup.enter.native="handleLogin"
            />
          </el-form-item>

          <div class="login-options">
            <el-checkbox v-model="form.remember">记住账号</el-checkbox>
            <a class="link" @click="forgot">忘记密码？</a>
          </div>

          <el-button type="primary" class="login-btn" :loading="loading" @click="handleLogin">
            登 录
          </el-button>
        </el-form>

        <div class="demo-hint">
          <i class="el-icon-info"></i>
          <span>初始账号：<b>admin</b> ／ 密码见 <code>db:seed</code> 终端输出，首次登录需修改密码</span>
        </div>
      </div>
      <div class="panel-footer">Express + Vue 2 + Element UI + SQLite</div>
    </div>
  </div>
</template>

<script>
const REMEMBER_KEY = 'cms_remember_username';

export default {
  name: 'LoginPage',
  data() {
    return {
      loading: false,
      form: {
        username: localStorage.getItem(REMEMBER_KEY) || '',
        password: '',
        remember: Boolean(localStorage.getItem(REMEMBER_KEY)),
      },
      rules: {
        username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
      },
    };
  },
  methods: {
    handleLogin() {
      this.$refs.form.validate(async (valid) => {
        if (!valid) return;
        this.loading = true;
        try {
          if (this.form.remember) localStorage.setItem(REMEMBER_KEY, this.form.username);
          else localStorage.removeItem(REMEMBER_KEY);
          await this.$store.dispatch('user/login', {
            username: this.form.username.trim(),
            password: this.form.password,
          });
          const redirect = this.$route.query.redirect || '/dashboard';
          this.$router.replace(redirect);
        } catch {
          // 错误提示由 http 拦截器统一处理
        } finally {
          this.loading = false;
        }
      });
    },
    forgot() {
      this.$message.info('请联系系统管理员重置密码');
    },
  },
};
</script>