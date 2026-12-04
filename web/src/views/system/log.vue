<template>
  <div>
    <div class="page-head">
      <div>
        <h2>操作日志</h2>
        <div class="sub">记录后台所有写操作，便于安全审计与问题追踪</div>
      </div>
    </div>

    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" class="filter-form" @submit.native.prevent="search">
        <el-form-item v-if="canLoadUsers" label="操作人">
          <el-select v-model="filters.userId" clearable filterable placeholder="全部用户" style="width:160px;">
            <el-option v-for="user in users" :key="user.id" :label="user.username" :value="user.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="模块">
          <el-select v-model="filters.module" clearable placeholder="全部模块" style="width:150px;">
            <el-option v-for="(label, key) in moduleLabels" :key="key" :label="label" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="动作">
          <el-select v-model="filters.action" clearable placeholder="全部动作" style="width:150px;">
            <el-option v-for="(label, key) in actionLabels" :key="key" :label="label" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间范围">
          <el-date-picker
            v-model="filters.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="yyyy-MM-dd"
            style="width:250px;"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="el-icon-search" @click="search">查询</el-button>
          <el-button icon="el-icon-refresh" @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <el-table v-loading="loading" :data="list" style="width:100%">
        <el-table-column label="时间" width="160">
          <template slot-scope="scope">{{ formatDate(scope.row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作人" width="130">
          <template slot-scope="scope"><code style="color:#2563eb;">{{ scope.row.username || '系统' }}</code></template>
        </el-table-column>
        <el-table-column label="模块" width="110">
          <template slot-scope="scope">{{ moduleLabels[scope.row.module] || scope.row.module }}</template>
        </el-table-column>
        <el-table-column label="动作" width="110">
          <template slot-scope="scope">
            <el-tag size="mini" :type="actionType(scope.row.action)" effect="light">
              {{ actionLabels[scope.row.action] || scope.row.action }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="ip" label="IP 地址" width="140" />
        <el-table-column prop="targetId" label="对象 ID" width="90" />
        <el-table-column label="详情" min-width="240">
          <template slot-scope="scope">
            <span class="text-muted">{{ truncate(scope.row.detail) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template slot-scope="scope">
            <el-button type="text" size="mini" icon="el-icon-view" @click="openDetail(scope.row)">详情</el-button>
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

    <el-drawer title="日志详情" :visible.sync="drawerVisible" size="40%" append-to-body>
      <div v-if="detailRow" style="padding:0 20px 20px;">
        <div class="info-list">
          <div class="info-row"><span>时间</span><b>{{ formatDate(detailRow.createdAt) }}</b></div>
          <div class="info-row"><span>操作人</span><b>{{ detailRow.username || '系统' }}</b></div>
          <div class="info-row"><span>模块 / 动作</span><b>{{ detailRow.module }} / {{ detailRow.action }}</b></div>
          <div class="info-row"><span>IP 地址</span><b>{{ detailRow.ip }}</b></div>
          <div class="info-row"><span>User Agent</span><b style="word-break:break-all;">{{ detailRow.userAgent }}</b></div>
        </div>
        <div style="margin-top:16px;font-size:13px;font-weight:600;color:#334155;">请求详情</div>
        <pre class="log-detail-pre">{{ prettyDetail }}</pre>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import logApi from '@/api/log';
import userApi from '@/api/user';
import { formatDate, ACTION_TYPE } from '@/utils/format';

export default {
  name: 'LogPage',
  data() {
    return {
      loading: false,
      list: [],
      total: 0,
      page: 1,
      pageSize: 10,
      users: [],
      drawerVisible: false,
      detailRow: null,
      filters: {
        userId: null, module: '', action: '', dateRange: [],
      },
      moduleLabels: {
        auth: '认证',
        articles: '文章',
        categories: '分类',
        tags: '标签',
        media: '媒体',
        users: '用户',
        roles: '角色',
        settings: '系统设置',
      },
      actionLabels: {
        login: '登录',
        logout: '退出',
        refresh: '刷新令牌',
        create: '创建',
        update: '更新',
        delete: '删除',
        publish: '发布/撤回',
        top: '置顶',
        upload: '上传',
        status: '状态变更',
        'change-password': '修改密码',
        'reset-password': '重置密码',
      },
    };
  },
  computed: {
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    canLoadUsers() {
      return this.perms.includes('*') || this.perms.includes('user:list');
    },
    prettyDetail() {
      if (!this.detailRow || !this.detailRow.detail) return '—';
      try {
        return JSON.stringify(JSON.parse(this.detailRow.detail), null, 2);
      } catch {
        return this.detailRow.detail;
      }
    },
  },
  created() {
    this.loadList();
    if (this.canLoadUsers) this.loadUsers();
  },
  methods: {
    formatDate,
    actionType(action) {
      return ACTION_TYPE[action] || 'info';
    },
    truncate(text) {
      const value = String(text || '');
      return value.length > 80 ? `${value.slice(0, 80)}…` : (value || '—');
    },
    async loadList() {
      this.loading = true;
      try {
        const [startDate, endDate] = this.filters.dateRange || [];
        const data = await logApi.list({
          page: this.page,
          pageSize: this.pageSize,
          userId: this.filters.userId || undefined,
          module: this.filters.module || undefined,
          action: this.filters.action || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });
        this.list = data.list;
        this.total = data.total;
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
    async loadUsers() {
      try {
        const data = await userApi.list({ page: 1, pageSize: 100 });
        this.users = data.list;
      } catch {
        this.users = [];
      }
    },
    search() {
      this.page = 1;
      this.loadList();
    },
    reset() {
      this.filters = {
        userId: null, module: '', action: '', dateRange: [],
      };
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
    openDetail(row) {
      this.detailRow = row;
      this.drawerVisible = true;
    },
  },
};
</script>