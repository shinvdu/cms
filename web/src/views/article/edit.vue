<template>
  <div v-loading="loading">
    <div class="page-head">
      <div style="display:flex;align-items:center;gap:12px;">
        <el-button icon="el-icon-back" circle size="small" @click="goBack" />
        <div>
          <h2>{{ isEdit ? '编辑文章' : '新建文章' }}</h2>
          <div class="sub">
            <template v-if="isEdit">
              ID #{{ form.id }} · 更新于 {{ formatDate(form.updatedAt || form.createdAt) }}
            </template>
            <template v-else>填写内容后保存草稿或直接发布</template>
          </div>
        </div>
      </div>
      <div>
        <el-tag v-if="isEdit" :type="statusMeta.type" effect="light">{{ statusMeta.text }}</el-tag>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :span="17">
        <el-card shadow="never" class="card-section">
          <div slot="header" class="card-head"><span>基础信息</span></div>
          <el-form ref="form" :model="form" :rules="rules" label-position="top">
            <el-form-item label="标题" prop="title">
              <el-input v-model="form.title" maxlength="200" show-word-limit placeholder="请输入文章标题" />
            </el-form-item>
            <el-form-item label="Slug（URL 别名，可选）">
              <el-input v-model="form.slug" placeholder="留空则根据标题自动生成拼音 slug" />
            </el-form-item>
            <el-form-item label="摘要">
              <el-input
                v-model="form.summary"
                type="textarea"
                :rows="2"
                maxlength="500"
                show-word-limit
                placeholder="一句话概括文章内容"
              />
            </el-form-item>
            <el-form-item label="封面">
              <UploadImage v-model="form.cover" width="180px" height="110px" />
            </el-form-item>
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item v-if="canCategory" label="分类">
                  <el-select v-model="form.categoryId" clearable placeholder="选择分类" style="width:100%;">
                    <el-option v-for="item in categoryOptions" :key="item.id" :label="item.label" :value="item.id" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item v-if="canTag" label="标签">
                  <el-select
                    v-model="form.tagIds"
                    multiple
                    filterable
                    allow-create
                    default-first-option
                    placeholder="选择或输入后回车创建"
                    style="width:100%;"
                    @change="handleTagChange"
                  >
                    <el-option v-for="item in tags" :key="item.id" :label="item.name" :value="item.id" />
                  </el-select>
                </el-form-item>
              </el-col>
            </el-row>
          </el-form>
        </el-card>

        <el-card shadow="never" class="card-section">
          <div slot="header" class="card-head"><span>正文内容</span></div>
          <RichEditor v-model="form.content" />
          <div class="upload-tip" style="margin-top:8px;font-size:11.5px;color:#94a3b8;">
            正文 HTML 会由服务端二次清洗后保存为 content_html，前端展示始终使用清洗后的内容。
          </div>
        </el-card>
      </el-col>

      <el-col :span="7">
        <el-card shadow="never" class="card-section">
          <div slot="header" class="card-head"><span>发布设置</span></div>
          <el-form label-position="top">
            <el-form-item label="保存后状态">
              <el-radio-group v-model="targetStatus">
                <el-radio label="draft">保存草稿</el-radio>
                <el-radio label="scheduled">定时发布</el-radio>
                <el-radio label="published">立即发布</el-radio>
                <el-radio v-if="isEdit && ['published', 'archived'].includes(currentStatus)" label="archived">归档</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item v-if="targetStatus === 'scheduled'" label="发布时间">
              <el-date-picker
                v-model="form.publishedAt"
                type="datetime"
                placeholder="选择未来的发布时间"
                style="width:100%;"
              />
            </el-form-item>
            <el-form-item v-if="isEdit && form.publishedAt && targetStatus !== 'scheduled'" label="当前发布时间">
              <span class="text-muted">{{ formatDate(form.publishedAt) }}</span>
            </el-form-item>
          </el-form>

          <el-button type="primary" style="width:100%;" :loading="saving" @click="saveAndApply">
            保存并应用状态
          </el-button>
          <el-button style="width:100%;margin:10px 0 0 0;" :loading="saving" @click="saveOnly">
            仅保存内容
          </el-button>
          <el-button v-if="isEdit && currentStatus === 'published'" type="text" class="danger-text" style="width:100%;" @click="withdraw">
            撤回为草稿
          </el-button>
        </el-card>

        <el-card v-if="isEdit" shadow="never">
          <div slot="header" class="card-head"><span>文章信息</span></div>
          <div class="info-list">
            <div class="info-row"><span>文章 ID</span><b>#{{ form.id }}</b></div>
            <div class="info-row"><span>Slug</span><b style="word-break:break-all;">{{ form.slug || '自动生成' }}</b></div>
            <div class="info-row"><span>创建时间</span><b>{{ formatDate(form.createdAt) }}</b></div>
            <div class="info-row"><span>更新时间</span><b>{{ formatDate(form.updatedAt) }}</b></div>
            <div class="info-row"><span>浏览量</span><b>{{ form.viewCount || 0 }}</b></div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script>
import articleApi from '@/api/article';
import categoryApi from '@/api/category';
import tagApi from '@/api/tag';
import RichEditor from '@/components/RichEditor.vue';
import UploadImage from '@/components/UploadImage.vue';
import { formatDate, STATUS_MAP } from '@/utils/format';

const emptyForm = () => ({
  id: null,
  title: '',
  slug: '',
  summary: '',
  cover: '',
  categoryId: null,
  tagIds: [],
  content: '',
  status: 'draft',
  publishedAt: null,
  createdAt: null,
  updatedAt: null,
  viewCount: 0,
});

export default {
  name: 'ArticleEdit',
  components: { RichEditor, UploadImage },
  data() {
    return {
      loading: false,
      saving: false,
      form: emptyForm(),
      currentStatus: 'draft',
      targetStatus: 'draft',
      categories: [],
      tags: [],
      rules: {
        title: [{ required: true, message: '请输入文章标题', trigger: 'blur' }],
      },
    };
  },
  computed: {
    isEdit() {
      return Boolean(this.$route.params.id);
    },
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    canCategory() {
      return this.perms.includes('*') || this.perms.includes('category:list');
    },
    canTag() {
      return this.perms.includes('*') || this.perms.includes('tag:list');
    },
    statusMeta() {
      return STATUS_MAP[this.currentStatus] || { text: this.currentStatus, type: 'info' };
    },
    categoryOptions() {
      const out = [];
      const walk = (nodes, depth) => {
        nodes.forEach((node) => {
          out.push({ id: node.id, label: `${depth ? '└ ' : ''}${node.name}` });
          if (node.children && node.children.length) walk(node.children, depth + 1);
        });
      };
      walk(this.categories, 0);
      return out;
    },
  },
  created() {
    if (this.canCategory) this.loadCategories();
    if (this.canTag) this.loadTags();
    if (this.isEdit) this.loadArticle();
  },
  methods: {
    formatDate,
    goBack() {
      this.$router.push('/articles');
    },
    async loadCategories() {
      try {
        this.categories = await categoryApi.list();
      } catch {
        this.categories = [];
      }
    },
    async loadTags() {
      try {
        const data = await tagApi.list({ page: 1, pageSize: 100 });
        this.tags = data.list;
      } catch {
        this.tags = [];
      }
    },
    async loadArticle() {
      this.loading = true;
      try {
        const data = await articleApi.detail(this.$route.params.id);
        this.form = {
          id: data.id,
          title: data.title,
          slug: data.slug || '',
          summary: data.summary || '',
          cover: data.cover || '',
          categoryId: data.categoryId || null,
          tagIds: (data.tags || []).map((t) => t.id),
          content: data.content || '',
          status: data.status,
          publishedAt: data.publishedAt ? new Date(data.publishedAt) : null,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          viewCount: data.viewCount,
        };
        this.currentStatus = data.status;
        this.targetStatus = data.status;
      } catch {
        this.$router.replace('/articles');
      } finally {
        this.loading = false;
      }
    },
    async handleTagChange(values) {
      const names = values.filter((v) => typeof v === 'string');
      if (!names.length) return;
      const ids = values.filter((v) => typeof v === 'number');
      for (const name of names) {
        const existing = this.tags.find((t) => t.name === name);
        if (existing) {
          ids.push(existing.id);
          continue;
        }
        try {
          const created = await tagApi.create({ name });
          ids.push(created.id);
        } catch {
          // 可能并发创建冲突，刷新后按名称匹配
        }
      }
      await this.loadTags();
      const resolved = names
        .map((name) => this.tags.find((t) => t.name === name))
        .filter(Boolean)
        .map((t) => t.id);
      this.form.tagIds = [...new Set([...ids, ...resolved])];
    },
    buildPayload() {
      return {
        title: this.form.title.trim(),
        slug: this.form.slug.trim() || undefined,
        summary: this.form.summary,
        cover: this.form.cover || null,
        categoryId: this.form.categoryId || null,
        tagIds: this.form.tagIds.filter((v) => typeof v === 'number'),
        content: this.form.content || '',
      };
    },
    validateForm() {
      return new Promise((resolve) => {
        this.$refs.form.validate((valid) => resolve(valid));
      });
    },
    async persist() {
      const payload = this.buildPayload();
      if (this.form.id) {
        await articleApi.update(this.form.id, payload);
        return this.form.id;
      }
      const created = await articleApi.create(payload);
      this.form.id = created.id;
      this.form.slug = created.slug;
      return created.id;
    },
    applyStatus(id) {
      const payload = { status: this.targetStatus };
      if (this.targetStatus === 'scheduled') {
        if (!this.form.publishedAt) throw new Error('请选择定时发布时间');
        payload.publishedAt = new Date(this.form.publishedAt).toISOString();
      }
      return articleApi.setStatus(id, payload);
    },
    async saveOnly() {
      if (!(await this.validateForm())) return;
      this.saving = true;
      try {
        const id = await this.persist();
        this.$message.success(this.form.id ? '内容已保存' : '草稿已创建');
        if (!this.isEdit) this.$router.replace(`/articles/${id}/edit`);
        else this.loadArticle();
      } catch {
        // 拦截器已提示
      } finally {
        this.saving = false;
      }
    },
    async saveAndApply() {
      if (!(await this.validateForm())) return;
      if (this.targetStatus === 'scheduled' && !this.form.publishedAt) {
        this.$message.error('请选择定时发布时间');
        return;
      }
      this.saving = true;
      try {
        const id = await this.persist();
        if (this.targetStatus !== this.currentStatus || this.targetStatus === 'scheduled') {
          await this.applyStatus(id);
        }
        this.$message.success('文章已保存');
        if (!this.isEdit) this.$router.replace(`/articles/${id}/edit`);
        else this.loadArticle();
      } catch {
        // 拦截器已提示
      } finally {
        this.saving = false;
      }
    },
    async withdraw() {
      try {
        await this.$confirm('确定撤回为草稿吗？撤回后将清空发布时间。', '撤回文章', {
          confirmButtonText: '撤回',
          cancelButtonText: '取消',
          type: 'warning',
        });
        await articleApi.setStatus(this.form.id, { status: 'draft' });
        this.$message.success('已撤回为草稿');
        this.loadArticle();
      } catch {
        // 取消或接口报错
      }
    },
  },
};
</script>