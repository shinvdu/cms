<template>
  <div>
    <div class="page-head">
      <div>
        <h2>分类管理</h2>
        <div class="sub">支持无限级分类；删除分类后，其下文章将变为未分类</div>
      </div>
      <el-button v-perm="'category:create'" type="primary" icon="el-icon-plus" @click="openCreate">
        新建分类
      </el-button>
    </div>

    <el-card shadow="never">
      <el-table
        v-loading="loading"
        :data="categories"
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
        style="width:100%"
      >
        <el-table-column label="分类名称" min-width="220">
          <template slot-scope="scope">
            <span style="color:#475569;margin-right:8px;">
              <i :class="scope.row.children && scope.row.children.length ? 'el-icon-folder-opened' : 'el-icon-document'"></i>
            </span>
            <span style="font-weight:500;color:#1e293b;">{{ scope.row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="slug" label="URL 别名" width="170" />
        <el-table-column prop="count" label="文章数" width="90" align="center" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column label="状态" width="90" align="center">
          <template slot-scope="scope">
            <el-switch
              v-model="scope.row.status"
              :active-value="1"
              :inactive-value="0"
              :disabled="!canUpdate"
              @change="toggleStatus(scope.row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="150">
          <template slot-scope="scope">{{ formatDate(scope.row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template slot-scope="scope">
            <el-button v-perm="'category:update'" type="text" size="mini" icon="el-icon-edit" @click="openEdit(scope.row)">
              编辑
            </el-button>
            <el-button v-perm="'category:delete'" type="text" size="mini" class="danger-text" icon="el-icon-delete" @click="remove(scope.row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog :title="form.id ? '编辑分类' : '新建分类'" :visible.sync="dialogVisible" width="520px" :close-on-click-modal="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="form.name" maxlength="50" placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item label="父分类">
          <el-cascader
            v-model="form.parentId"
            :options="parentOptions"
            :props="{ value: 'id', label: 'name', children: 'children', checkStrictly: true, emitPath: false, expandTrigger: 'hover' }"
            clearable
            placeholder="不选择则为顶级分类"
            style="width:100%;"
          />
        </el-form-item>
        <el-form-item label="URL 别名">
          <el-input v-model="form.slug" placeholder="留空则根据名称自动生成" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="9999" />
          <span class="text-muted" style="margin-left:10px;">数字越小越靠前</span>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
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
import categoryApi from '@/api/category';
import { formatDate } from '@/utils/format';

const emptyForm = () => ({
  id: null, name: '', slug: '', parentId: null, sort: 0, status: 1,
});

export default {
  name: 'CategoryPage',
  data() {
    return {
      loading: false,
      saving: false,
      categories: [],
      dialogVisible: false,
      form: emptyForm(),
      rules: {
        name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }],
      },
    };
  },
  computed: {
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    canUpdate() {
      return this.perms.includes('*') || this.perms.includes('category:update');
    },
    parentOptions() {
      const excludeId = this.form.id;
      const filter = (nodes) => nodes
        .filter((node) => node.id !== excludeId)
        .map((node) => ({
          ...node,
          children: filter(node.children || []),
        }));
      return filter(this.categories);
    },
  },
  created() {
    this.loadList();
  },
  methods: {
    formatDate,
    async loadList() {
      this.loading = true;
      try {
        this.categories = await categoryApi.list();
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
    openCreate() {
      this.form = emptyForm();
      this.dialogVisible = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    openEdit(row) {
      this.form = {
        id: row.id,
        name: row.name,
        slug: row.slug,
        parentId: row.parentId || null,
        sort: row.sort,
        status: row.status,
      };
      this.dialogVisible = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    submit() {
      this.$refs.form.validate(async (valid) => {
        if (!valid) return;
        this.saving = true;
        try {
          const payload = {
            name: this.form.name,
            slug: this.form.slug.trim() || undefined,
            parentId: this.form.parentId || null,
            sort: this.form.sort,
            status: this.form.status,
          };
          if (this.form.id) await categoryApi.update(this.form.id, payload);
          else await categoryApi.create(payload);
          this.$message.success('分类已保存');
          this.dialogVisible = false;
          this.loadList();
        } catch {
          // 拦截器已提示
        } finally {
          this.saving = false;
        }
      });
    },
    async toggleStatus(row) {
      try {
        await categoryApi.update(row.id, { status: row.status });
        this.$message.success('状态已更新');
      } catch {
        row.status = row.status ? 0 : 1;
      }
    },
    async remove(row) {
      try {
        await this.$confirm(`确定删除分类「${row.name}」吗？`, '删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        });
        await categoryApi.remove(row.id);
        this.$message.success('分类已删除');
        this.loadList();
      } catch {
        // 取消或接口报错
      }
    },
  },
};
</script>