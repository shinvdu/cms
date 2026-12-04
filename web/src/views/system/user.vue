<template>
  <div>
    <div class="page-head">
      <div>
        <h2>用户管理</h2>
        <div class="sub">账号与角色绑定后即获得对应权限；禁用账号会立即吊销其刷新令牌</div>
      </div>
      <el-button v-perm="'user:create'" type="primary" icon="el-icon-plus" @click="openCreate">新建用户</el-button>
    </div>

    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" class="filter-form" @submit.native.prevent="search">
        <el-form-item label="关键词">
          <el-input
            v-model="filters.keyword"
            clearable
            prefix-icon="el-icon-search"
            placeholder="用户名 / 昵称 / 邮箱"
            style="width:240px;"
            @keyup.enter.native="search"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部" style="width:120px;">
            <el-option label="启用" :value="1" />
            <el-option label="禁用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="el-icon-search" @click="search">查询</el-button>
          <el-button icon="el-icon-refresh" @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="list" style="width:100%">
        <el-table-column label="用户" min-width="190">
          <template slot-scope="scope">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="avatar">{{ (scope.row.nickname || scope.row.username).slice(0, 1) }}</span>
              <div>
                <div style="font-weight:500;color:#1e293b;">{{ scope.row.nickname || scope.row.username }}</div>
                <div class="text-muted">{{ scope.row.username }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="email" label="邮箱" min-width="180">
          <template slot-scope="scope">{{ scope.row.email || '—' }}</template>
        </el-table-column>
        <el-table-column label="角色" min-width="170">
          <template slot-scope="scope">
            <el-tag v-for="role in scope.row.roles" :key="role.id" size="mini" class="soft-tag">{{ role.name }}</el-tag>
            <span v-if="!scope.row.roles.length" class="text-muted">未分配</span>
          </template>
        </el-table-column>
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
        <el-table-column label="最近登录" width="150">
          <template slot-scope="scope">{{ scope.row.lastLoginAt ? formatDate(scope.row.lastLoginAt) : '从未登录' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template slot-scope="scope">
            <el-button v-perm="'user:update'" type="text" size="mini" icon="el-icon-edit" @click="openEdit(scope.row)">编辑</el-button>
            <el-button v-perm="'user:reset-password'" type="text" size="mini" icon="el-icon-key" @click="resetPassword(scope.row)">重置密码</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pagination-wrap">
        <el-pagination
          background
          layout="total, sizes, prev, pager, next"
          :page-sizes="[10, 20, 50]"
          :page-size="pageSize"
          :current-page="page"
          :total="total"
          @size-change="onSizeChange"
          @current-change="onPageChange"
        />
      </div>
    </el-card>

    <el-dialog :title="form.id ? '编辑用户' : '新建用户'" :visible.sync="dialogVisible" width="540px" :close-on-click-modal="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="82px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" maxlength="30" placeholder="字母、数字、下划线，至少 3 位" />
        </el-form-item>
        <el-form-item label="昵称">
          <el-input v-model="form.nickname" maxlength="50" placeholder="显示名称" />
        </el-form-item>
        <el-form-item v-if="!form.id" label="初始密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="至少 8 位，含字母和数字" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model="form.email" placeholder="可选" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.roleIds" multiple filterable placeholder="选择角色" style="width:100%;">
            <el-option v-for="role in roleOptions" :key="role.id" :label="role.name" :value="role.id" />
          </el-select>
        </el-form-item>
        <el-alert
          v-if="!form.id"
          title="新用户首次登录后会被要求修改初始密码。"
          type="info"
          :closable="false"
          show-icon
        />
      </el-form>
      <span slot="footer">
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import userApi from '@/api/user';
import { formatDate } from '@/utils/format';

const emptyForm = () => ({
  id: null, username: '', nickname: '', password: '', email: '', roleIds: [],
});

export default {
  name: 'UserPage',
  data() {
    return {
      loading: false,
      saving: false,
      list: [],
      total: 0,
      page: 1,
      pageSize: 10,
      filters: { keyword: '', status: '' },
      roleOptions: [],
      dialogVisible: false,
      form: emptyForm(),
      rules: {
        username: [
          { required: true, message: '请输入用户名', trigger: 'blur' },
          { pattern: /^[a-zA-Z0-9_]{3,30}$/, message: '3-30 位字母、数字或下划线', trigger: 'blur' },
        ],
        password: [
          { required: true, message: '请输入初始密码', trigger: 'blur' },
          { pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/, message: '至少 8 位且包含字母和数字', trigger: 'blur' },
        ],
      },
    };
  },
  computed: {
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    canUpdate() {
      return this.perms.includes('*') || this.perms.includes('user:update');
    },
  },
  created() {
    this.loadList();
    this.loadRoleOptions();
  },
  methods: {
    formatDate,
    async loadList() {
      this.loading = true;
      try {
        const data = await userApi.list({
          page: this.page,
          pageSize: this.pageSize,
          keyword: this.filters.keyword || undefined,
          status: this.filters.status === '' ? undefined : this.filters.status,
        });
        this.list = data.list;
        this.total = data.total;
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
    async loadRoleOptions() {
      try {
        this.roleOptions = await userApi.roleOptions();
      } catch {
        this.roleOptions = [];
      }
    },
    search() {
      this.page = 1;
      this.loadList();
    },
    reset() {
      this.filters = { keyword: '', status: '' };
      this.page = 1;
      this.loadList();
    },
    onSizeChange(size) {
      this.pageSize = size;
      this.page = 1;
      this.loadList();
    },
    onPageChange(page) {
      this.page = page;
      this.loadList();
    },
    openCreate() {
      this.form = emptyForm();
      this.dialogVisible = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    openEdit(row) {
      this.form = {
        id: row.id,
        username: row.username,
        nickname: row.nickname,
        password: '',
        email: row.email || '',
        roleIds: (row.roles || []).map((r) => r.id),
      };
      this.dialogVisible = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    submit() {
      this.$refs.form.validate(async (valid) => {
        if (!valid) return;
        this.saving = true;
        try {
          if (this.form.id) {
            await userApi.update(this.form.id, {
              username: this.form.username.trim(),
              nickname: this.form.nickname,
              email: this.form.email,
              roleIds: this.form.roleIds,
            });
          } else {
            await userApi.create({
              username: this.form.username.trim(),
              password: this.form.password,
              nickname: this.form.nickname,
              email: this.form.email,
              roleIds: this.form.roleIds,
            });
          }
          this.$message.success('用户已保存');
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
        await userApi.setStatus(row.id, row.status);
        this.$message.success('状态已更新');
      } catch {
        row.status = row.status ? 0 : 1;
      }
    },
    async resetPassword(row) {
      try {
        const { value } = await this.$prompt(
          `为用户「${row.username}」设置新密码（至少 8 位，含字母和数字）`,
          '重置密码',
          {
            confirmButtonText: '重置',
            cancelButtonText: '取消',
            inputType: 'password',
            inputPattern: /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/,
            inputErrorMessage: '至少 8 位且包含字母和数字',
          },
        );
        await userApi.resetPassword(row.id, value);
        this.$message.success('密码已重置，该用户下次登录需修改密码');
      } catch {
        // 取消或接口报错
      }
    },
  },
};
</script>