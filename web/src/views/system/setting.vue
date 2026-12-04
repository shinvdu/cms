<template>
  <div v-loading="loading">
    <div class="page-head">
      <div>
        <h2>系统设置</h2>
        <div class="sub">站点基础信息与运行环境概览</div>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :span="14">
        <el-card shadow="never">
          <div slot="header" class="card-head"><span>基础设置</span></div>
          <el-form ref="form" :model="form" label-width="96px">
            <el-form-item label="站点名称">
              <el-input v-model="form.siteName" maxlength="30" show-word-limit />
            </el-form-item>
            <el-form-item label="站点描述">
              <el-input v-model="form.siteDescription" type="textarea" :rows="3" maxlength="120" show-word-limit />
            </el-form-item>
            <el-form-item label="站点 Logo">
              <UploadImage v-model="form.siteLogo" width="72px" height="72px" tip="建议 200×200px，PNG / JPG" />
            </el-form-item>
            <el-form-item label="ICP 备案号">
              <el-input v-model="form.icpNumber" style="width:280px;" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
              <el-button @click="resetDefault">恢复默认</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
      <el-col :span="10">
        <el-card shadow="never">
          <div slot="header" class="card-head"><span>系统信息</span></div>
          <div class="info-list">
            <div class="info-row"><span>系统版本</span><b>v0.1.0</b></div>
            <div class="info-row"><span>运行环境</span><b>Node.js ≥ 20 · Express 5</b></div>
            <div class="info-row"><span>前端框架</span><b>Vue 2.7 + Element UI</b></div>
            <div class="info-row"><span>数据库</span><b>SQLite 3（WAL 模式）</b></div>
            <div class="info-row"><span>API 前缀</span><b>/api/v1</b></div>
            <div class="info-row"><span>富文本编辑器</span><b>wangEditor 5</b></div>
            <div class="info-row"><span>上传目录</span><b>server/uploads</b></div>
          </div>
        </el-card>
        <el-card shadow="never" style="margin-top:16px;">
          <div slot="header" class="card-head"><span>安全提示</span></div>
          <div class="text-muted" style="line-height:1.9;">
            生产环境请使用 32 位以上随机 JWT_SECRET；上传目录应由 Nginx 禁止脚本执行；
            每日备份 SQLite 与 uploads，并定期做恢复演练。
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script>
import settingApi from '@/api/setting';
import UploadImage from '@/components/UploadImage.vue';

const DEFAULTS = {
  siteName: 'CMS 内容管理系统',
  siteLogo: '',
  siteDescription: '专注内容生产与运营的一体化平台，支持文章撰写、审核、发布与数据统计。',
  icpNumber: '',
};

export default {
  name: 'SettingPage',
  components: { UploadImage },
  data() {
    return {
      loading: false,
      saving: false,
      form: { ...DEFAULTS },
    };
  },
  created() {
    this.loadSettings();
  },
  methods: {
    async loadSettings() {
      this.loading = true;
      try {
        const data = await settingApi.get();
        this.form = {
          siteName: data.siteName || '',
          siteLogo: data.siteLogo || '',
          siteDescription: data.siteDescription || '',
          icpNumber: data.icpNumber || '',
        };
        this.$store.commit('app/SET_SITE_NAME', this.form.siteName);
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
    async save() {
      this.saving = true;
      try {
        const data = await settingApi.update({
          siteName: this.form.siteName,
          siteLogo: this.form.siteLogo,
          siteDescription: this.form.siteDescription,
          icpNumber: this.form.icpNumber,
        });
        this.form = {
          siteName: data.siteName || '',
          siteLogo: data.siteLogo || '',
          siteDescription: data.siteDescription || '',
          icpNumber: data.icpNumber || '',
        };
        this.$store.commit('app/SET_SITE_NAME', this.form.siteName);
        this.$message.success('设置已保存');
      } catch {
        // 拦截器已提示
      } finally {
        this.saving = false;
      }
    },
    resetDefault() {
      this.form = { ...DEFAULTS };
      this.$message.info('已恢复默认值，点击“保存设置”后生效');
    },
  },
};
</script>