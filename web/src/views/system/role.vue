<template>
  <div>
    <div class="page-head">
      <div>
        <h2>角色管理</h2>
        <div class="sub">角色绑定权限点，用户通过角色获得权限；内置角色不可删除</div>
      </div>
      <el-button v-perm="'role:create'" type="primary" icon="el-icon-plus" @click="openCreate">新建角色</el-button>
    </div>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="roles" style="width:100%">
        <el-table-column label="角色名称" min-width="200">
          <template slot-scope="scope">
            <span style="font-weight:500;color:#1e293b;">{{ scope.row.name }}</span>
            <el-tag v-if="scope.row.isBuiltin" size="mini" type="info" effect="plain" style="margin-left:8px;">内置</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="角色编码" width="170">
          <template slot-scope="scope"><code style="color:#2563eb;">{{ scope.row.code }}</code></template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="240" />
        <el-table-column prop="userCount" label="用户数" width="90" align="center" />
        <el-table-column label="操作" width="200" fixed="right">
          <template slot-scope="scope">
            <el-button v-perm="'role:update'" type="text" size="mini" icon="el-icon-s-check" @click="openEdit(scope.row)">
              权限配置
            </el-button>
            <el-button
              v-perm="'role:delete'"
              type="text"
              size="mini"
              class="danger-text"
              icon="el-icon-delete"
              :disabled="scope.row.isBuiltin"
              @click="remove(scope.row)"
            >删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog :title="form.id ? '编辑角色' : '新建角色'" :visible.sync="dialogVisible" width="620px" :close-on-click-modal="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="角色编码" prop="code">
          <el-input v-model="form.code" :disabled="Boolean(form.id)" placeholder="小写字母、数字、下划线" />
        </el-form-item>
        <el-form-item label="角色名称" prop="name">
          <el-input v-model="form.name" maxlength="50" placeholder="请输入角色名称" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="200" />
        </el-form-item>
        <el-form-item label="权限">
          <el-alert
            v-if="isSuperAdminRole"
            title="超级管理员默认拥有系统全部权限。"
            type="info"
            :closable="false"
            show-icon
            style="margin-bottom:8px;"
          />
          <el-tree
            ref="tree"
            :data="permissionTree"
            show-checkbox
            node-key="id"
            default-expand-all
            :default-checked-keys="checkedKeys"
            style="max-height:360px;overflow:auto;border:1px solid #eef2f7;border-radius:8px;padding:8px 4px;"
          />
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
import roleApi from '@/api/role';

const GROUP_LABELS = {
  dashboard: '仪表盘',
  article: '文章管理',
  category: '分类管理',
  tag: '标签管理',
  media: '媒体库',
  user: '用户管理',
  role: '角色管理',
  setting: '系统设置',
  log: '操作日志',
};

export default {
  name: 'RolePage',
  data() {
    return {
      loading: false,
      saving: false,
      roles: [],
      permissions: [],
      dialogVisible: false,
      isSuperAdminRole: false,
      checkedKeys: [],
      form: {
        id: null, code: '', name: '', description: '', permissionCodes: [],
      },
      rules: {
        code: [
          { required: true, message: '请输入角色编码', trigger: 'blur' },
          { pattern: /^[a-z][a-z0-9_]{1,29}$/, message: '小写字母开头，可含数字与下划线', trigger: 'blur' },
        ],
        name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
      },
    };
  },
  computed: {
    permissionTree() {
      const groups = {};
      for (const perm of this.permissions) {
        const prefix = perm.code.split(':')[0];
        groups[prefix] = groups[prefix] || [];
        groups[prefix].push({
          id: perm.code,
          label: perm.name,
          code: perm.code,
        });
      }
      const nodes = Object.keys(groups)
        .sort()
        .map((prefix) => ({
          id: `group-${prefix}`,
          label: GROUP_LABELS[prefix] || prefix,
          disabled: this.isSuperAdminRole,
          children: groups[prefix].map((p) => ({ ...p, disabled: this.isSuperAdminRole })),
        }));
      return nodes;
    },
  },
  created() {
    this.loadRoles();
    this.loadPermissions();
  },
  methods: {
    async loadRoles() {
      this.loading = true;
      try {
        this.roles = await roleApi.list();
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
    async loadPermissions() {
      try {
        this.permissions = await roleApi.permissions();
      } catch {
        this.permissions = [];
      }
    },
    openCreate() {
      this.form = {
        id: null, code: '', name: '', description: '', permissionCodes: [],
      };
      this.isSuperAdminRole = false;
      this.checkedKeys = [];
      this.dialogVisible = true;
      this.$nextTick(() => {
        if (this.$refs.form) this.$refs.form.clearValidate();
        if (this.$refs.tree) this.$refs.tree.setCheckedKeys([]);
      });
    },
    openEdit(row) {
      this.form = {
        id: row.id,
        code: row.code,
        name: row.name,
        description: row.description,
        permissionCodes: row.permissions || [],
      };
      this.isSuperAdminRole = row.code === 'super_admin';
      this.checkedKeys = this.isSuperAdminRole
        ? this.permissions.map((p) => p.code)
        : (row.permissions || []);
      this.dialogVisible = true;
      this.$nextTick(() => {
        if (this.$refs.form) this.$refs.form.clearValidate();
        if (this.$refs.tree) this.$refs.tree.setCheckedKeys(this.checkedKeys);
      });
    },
    submit() {
      this.$refs.form.validate(async (valid) => {
        if (!valid) return;
        this.saving = true;
        try {
          const checked = this.$refs.tree ? this.$refs.tree.getCheckedKeys(true) : [];
          const permissionCodes = checked.filter((k) => !String(k).startsWith('group-'));
          const payload = {
            name: this.form.name,
            description: this.form.description,
            permissionCodes,
          };
          if (this.form.id) {
            await roleApi.update(this.form.id, payload);
          } else {
            await roleApi.create({ ...payload, code: this.form.code });
          }
          this.$message.success('角色已保存');
          this.dialogVisible = false;
          this.loadRoles();
        } catch {
          // 拦截器已提示
        } finally {
          this.saving = false;
        }
      });
    },
    async remove(row) {
      try {
        await this.$confirm(`确定删除角色「${row.name}」吗？`, '删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        });
        await roleApi.remove(row.id);
        this.$message.success('角色已删除');
        this.loadRoles();
      } catch {
        // 取消或接口报错
      }
    },
  },
};
</script>