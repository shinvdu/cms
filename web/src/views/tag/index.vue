<template>
  <div>
    <div class="page-head">
      <div>
        <h2>标签管理</h2>
        <div class="sub">标签用于跨分类的内容聚合，删除标签不会删除文章</div>
      </div>
      <el-button v-perm="'tag:create'" type="primary" icon="el-icon-plus" @click="openCreate">新建标签</el-button>
    </div>

    <el-row :gutter="16">
      <el-col :span="16">
        <el-card shadow="never">
          <div slot="header" class="card-head">
            <span>全部标签</span>
            <el-input
              v-model="keyword"
              clearable
              prefix-icon="el-icon-search"
              placeholder="搜索标签"
              size="small"
              style="width:200px;"
              @keyup.enter.native="search"
              @clear="search"
            />
          </div>
          <el-table v-loading="loading" :data="list" style="width:100%">
            <el-table-column label="标签" min-width="160">
              <template slot-scope="scope">
                <el-tag class="soft-tag">{{ scope.row.name }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="count" label="文章数" width="100" align="center" />
            <el-table-column label="创建时间" width="150">
              <template slot-scope="scope">{{ formatDate(scope.row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="140" fixed="right">
              <template slot-scope="scope">
                <el-button v-perm="'tag:update'" type="text" size="mini" icon="el-icon-edit" @click="openEdit(scope.row)">编辑</el-button>
                <el-button v-perm="'tag:delete'" type="text" size="mini" class="danger-text" icon="el-icon-delete" @click="remove(scope.row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pagination-wrap">
            <el-pagination
              background
              layout="total, prev, pager, next"
              :page-size="pageSize"
              :current-page="page"
              :total="total"
              @current-change="onPageChange"
            />
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <div slot="header" class="card-head"><span>标签云</span></div>
          <div v-loading="cloudLoading" class="tag-cloud">
            <el-tag
              v-for="tag in cloudTags"
              :key="tag.id"
              :style="{ fontSize: cloudSize(tag.count) + 'px' }"
              effect="plain"
            >{{ tag.name }}</el-tag>
            <span v-if="!cloudLoading && !cloudTags.length" class="text-muted">暂无标签</span>
          </div>
          <div style="margin-top:18px;font-size:12px;color:#94a3b8;line-height:1.8;">
            字体越大表示该标签下的文章越多。删除标签不会删除文章，只会解除关联。
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog :title="form.id ? '编辑标签' : '新建标签'" :visible.sync="dialogVisible" width="420px" :close-on-click-modal="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="72px" @submit.native.prevent="submit">
        <el-form-item label="标签名" prop="name">
          <el-input v-model="form.name" maxlength="50" placeholder="请输入标签名称" @keyup.enter.native="submit" />
        </el-form-item>
      </el-form>
      <span slot="footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import tagApi from '@/api/tag';
import { formatDate } from '@/utils/format';

export default {
  name: 'TagPage',
  data() {
    return {
      loading: false,
      cloudLoading: false,
      saving: false,
      list: [],
      cloudTags: [],
      total: 0,
      page: 1,
      pageSize: 10,
      keyword: '',
      dialogVisible: false,
      form: { id: null, name: '' },
      rules: { name: [{ required: true, message: '请输入标签名称', trigger: 'blur' }] },
    };
  },
  created() {
    this.loadList();
    this.loadCloud();
  },
  methods: {
    formatDate,
    async loadList() {
      this.loading = true;
      try {
        const data = await tagApi.list({
          page: this.page, pageSize: this.pageSize, keyword: this.keyword || undefined,
        });
        this.list = data.list;
        this.total = data.total;
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
    async loadCloud() {
      this.cloudLoading = true;
      try {
        const data = await tagApi.list({ page: 1, pageSize: 100 });
        this.cloudTags = data.list;
      } catch {
        this.cloudTags = [];
      } finally {
        this.cloudLoading = false;
      }
    },
    refreshAll() {
      this.loadList();
      this.loadCloud();
    },
    search() {
      this.page = 1;
      this.loadList();
    },
    onPageChange(page) {
      this.page = page;
      this.loadList();
    },
    cloudSize(count) {
      if (count >= 8) return 18;
      if (count >= 5) return 16;
      if (count >= 2) return 14;
      return 12;
    },
    openCreate() {
      this.form = { id: null, name: '' };
      this.dialogVisible = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    openEdit(row) {
      this.form = { id: row.id, name: row.name };
      this.dialogVisible = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    submit() {
      this.$refs.form.validate(async (valid) => {
        if (!valid) return;
        this.saving = true;
        try {
          if (this.form.id) await tagApi.update(this.form.id, { name: this.form.name.trim() });
          else await tagApi.create({ name: this.form.name.trim() });
          this.$message.success('标签已保存');
          this.dialogVisible = false;
          this.refreshAll();
        } catch {
          // 拦截器已提示
        } finally {
          this.saving = false;
        }
      });
    },
    async remove(row) {
      try {
        await this.$confirm(`确定删除标签「${row.name}」吗？`, '删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        });
        await tagApi.remove(row.id);
        this.$message.success('标签已删除');
        this.refreshAll();
      } catch {
        // 取消或接口报错
      }
    },
  },
};
</script>