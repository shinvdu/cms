<template>
  <div v-loading="loading">
    <div class="page-head">
      <div>
        <h2>仪表盘</h2>
        <div class="sub">你好，{{ user.nickname || user.username }}，今天也来创作好内容吧。</div>
      </div>
      <el-button v-perm="'article:create'" type="primary" icon="el-icon-plus" @click="$router.push('/articles/create')">
        新建文章
      </el-button>
    </div>

    <el-row :gutter="16" class="stat-row">
      <el-col :span="6" v-for="card in cards" :key="card.label">
        <el-card shadow="never" class="stat-card">
          <div class="stat-inner">
            <div class="stat-icon" :style="{ background: card.bg, color: card.color }">
              <i :class="card.icon"></i>
            </div>
            <div class="stat-meta">
              <div class="stat-label">{{ card.label }}</div>
              <div class="stat-value">{{ card.value }}</div>
            </div>
            <span class="stat-trend" :class="card.warn ? 'warn' : 'up'">{{ card.trend }}</span>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :span="16">
        <el-card shadow="never">
          <div slot="header" class="card-head">
            <span>近 7 日发布趋势</span>
            <el-tag size="mini" type="success" effect="plain">共 {{ weekTotal }} 篇</el-tag>
          </div>
          <div class="chart">
            <div class="chart-col" v-for="(item, index) in trend" :key="item.date">
              <div class="chart-bar-wrap">
                <span class="chart-val">{{ item.count }}</span>
                <div
                  class="chart-bar"
                  :class="{ hot: index === trend.length - 1 }"
                  :style="{ height: `${Math.max(2, (item.count / maxTrend) * 80)}%` }"
                ></div>
              </div>
              <span class="chart-date">{{ item.date }}</span>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <div slot="header" class="card-head">
            <span>内容状态分布</span>
            <span class="text-muted">共 {{ stats.articleTotal }} 篇</span>
          </div>
          <div class="dist-row" v-for="item in distribution" :key="item.status">
            <div class="dist-head">
              <span class="dist-dot" :style="{ background: item.color }"></span>
              <span>{{ item.label }}</span><b>{{ item.value }}</b>
            </div>
            <el-progress :percentage="item.pct" :stroke-width="8" :color="item.color" :show-text="false" />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="recent-card">
      <div slot="header" class="card-head">
        <span>最近更新</span>
        <el-button type="text" size="mini" @click="$router.push('/articles')">查看全部 →</el-button>
      </div>
      <el-table :data="recent" size="small" style="width:100%">
        <el-table-column label="标题" min-width="320">
          <template slot-scope="scope">
            <div class="art-title">
              <el-tag v-if="scope.row.isTop" size="mini" type="danger" effect="dark">置顶</el-tag>
              <span class="title-text">{{ scope.row.title }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="92">
          <template slot-scope="scope">
            <el-tag size="mini" :type="statusMap[scope.row.status] ? statusMap[scope.row.status].type : 'info'" effect="light">
              {{ statusMap[scope.row.status] ? statusMap[scope.row.status].text : scope.row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="分类" width="120">
          <template slot-scope="scope">{{ scope.row.category ? scope.row.category.name : '未分类' }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="150">
          <template slot-scope="scope">{{ formatDate(scope.row.updatedAt) }}</template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script>
import dashboardApi from '@/api/dashboard';
import { formatDate, STATUS_MAP } from '@/utils/format';

export default {
  name: 'Dashboard',
  data() {
    return {
      loading: true,
      stats: {
        articleTotal: 0,
        publishedCount: 0,
        draftCount: 0,
        scheduledCount: 0,
        archivedCount: 0,
        userCount: 0,
        mediaCount: 0,
        trend: [],
        distribution: [],
        recent: [],
      },
      statusMap: STATUS_MAP,
    };
  },
  computed: {
    user() {
      return this.$store.getters['user/user'] || {};
    },
    cards() {
      const total = this.stats.articleTotal || 0;
      const publishedPct = total ? Math.round((this.stats.publishedCount / total) * 100) : 0;
      return [
        {
          label: '文章总数', value: total, icon: 'el-icon-document', color: '#2563eb', bg: '#e8f0fe', trend: '全部内容',
        },
        {
          label: '已发布', value: this.stats.publishedCount, icon: 'el-icon-circle-check', color: '#16a34a', bg: '#e7f7ee', trend: `${publishedPct}% 已发布`,
        },
        {
          label: '草稿待完善', value: this.stats.draftCount, icon: 'el-icon-edit-outline', color: '#d97706', bg: '#fef3e2', trend: this.stats.scheduledCount ? `${this.stats.scheduledCount} 篇待定时` : '需关注', warn: true,
        },
        {
          label: '媒体文件', value: this.stats.mediaCount, icon: 'el-icon-picture-outline', color: '#7c3aed', bg: '#f1eafe', trend: '素材资产',
        },
      ];
    },
    trend() {
      return this.stats.trend || [];
    },
    maxTrend() {
      return Math.max(1, ...this.trend.map((t) => t.count));
    },
    weekTotal() {
      return this.trend.reduce((sum, item) => sum + item.count, 0);
    },
    distribution() {
      return this.stats.distribution || [];
    },
    recent() {
      return this.stats.recent || [];
    },
  },
  mounted() {
    this.loadStats();
  },
  methods: {
    formatDate,
    async loadStats() {
      this.loading = true;
      try {
        this.stats = await dashboardApi.stats();
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>