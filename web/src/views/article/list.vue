<template>
  <div>
    <div class="page-head">
      <div>
        <h2>文章管理</h2>
        <div class="sub">共 {{ total }} 篇内容，支持草稿、定时发布、发布与归档</div>
      </div>
      <el-button v-perm="'article:create'" type="primary" icon="el-icon-plus" @click="$router.push('/articles/create')">
        新建文章
      </el-button>
    </div>

    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" :model="filters" class="filter-form" @submit.native.prevent="search">
        <el-form-item label="关键词">
          <el-input
            v-model="filters.keyword"
            clearable
            prefix-icon="el-icon-search"
            placeholder="搜索标题 / 摘要"
            style="width:220px;"
            @keyup.enter.native="search"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部状态" style="width:140px;">
            <el-option v-for="(item, key) in statusMap" :key="key" :label="item.text" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="canCategory" label="分类">
          <el-select v-model="filters.categoryId" clearable placeholder="全部分类" style="width:160px;">
            <el-option v-for="item in categoryOptions" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="canTag" label="标签">
          <el-select v-model="filters.tagId" clearable filterable placeholder="全部标签" style="width:150px;">
            <el-option v-for="item in tags" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="el-icon-search" @click="search">查询</el-button>
          <el-button icon="el-icon-refresh" @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <div class="table-toolbar">
        <div>
          <el-button v-perm="'article:delete'" icon="el-icon-delete" :disabled="!selection.length" @click="batchDelete">
            批量删除
          </el-button>
        </div>
        <div style="display:flex;align-items:center;">
          <span class="total-hint">共 {{ total }} 篇</span>
          <el-tooltip content="刷新列表" placement="top">
            <el-button icon="el-icon-refresh" circle size="small" @click="loadArticles" />
          </el-tooltip>
        </div>
      </div>

      <el-table
        ref="table"
        v-loading="loading"
        :data="list"
        row-key="id"
        style="width:100%"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="46" />
        <el-table-column label="标题" min-width="220">
          <template slot-scope="scope">
            <div class="art-title">
              <el-tag v-if="scope.row.isTop" size="mini" type="danger" effect="dark" class="top-tag">置顶</el-tag>
              <span
                class="title-text"
                style="cursor:pointer;"
                @click="editArticle(scope.row)"
              >{{ scope.row.title }}</span>
            </div>
            <div class="art-summary">{{ scope.row.summary || '暂无摘要' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="分类" width="110">
          <template slot-scope="scope">
            <span class="cat-text">{{ scope.row.category ? scope.row.category.name : '未分类' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="标签" width="150">
          <template slot-scope="scope">
            <el-tag v-for="tag in scope.row.tags" :key="tag.id" size="mini" class="soft-tag">{{ tag.name }}</el-tag>
            <span v-if="!scope.row.tags.length" class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="92">
          <template slot-scope="scope">
            <el-tag size="mini" :type="statusMap[scope.row.status] ? statusMap[scope.row.status].type : 'info'" effect="light">
              {{ statusMap[scope.row.status] ? statusMap[scope.row.status].text : scope.row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="作者" width="110">
          <template slot-scope="scope">
            {{ scope.row.author ? (scope.row.author.nickname || scope.row.author.username) : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="150">
          <template slot-scope="scope">{{ formatDate(scope.row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="248" fixed="right">
          <template slot-scope="scope">
            <el-button v-perm="'article:update'" type="text" size="mini" icon="el-icon-edit" @click="editArticle(scope.row)">
              编辑
            </el-button>
            <el-button
              v-perm="'article:update'"
              type="text"
              size="mini"
              :icon="scope.row.isTop ? 'el-icon-bottom' : 'el-icon-top'"
              @click="toggleTop(scope.row)"
            >
              {{ scope.row.isTop ? '取消置顶' : '置顶' }}
            </el-button>
            <el-button v-perm="'article:publish'" type="text" size="mini" icon="el-icon-s-promotion" @click="togglePublish(scope.row)">
              {{ publishLabel(scope.row) }}
            </el-button>
            <el-button v-perm="'article:delete'" type="text" size="mini" class="danger-text" icon="el-icon-delete" @click="removeArticle(scope.row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap">
        <el-pagination
          background
          layout="total, sizes, prev, pager, next, jumper"
          :page-sizes="[10, 20, 50]"
          :page-size="pageSize"
          :current-page="page"
          :total="total"
          @size-change="onSizeChange"
          @current-change="onPageChange"
        />
      </div>
    </el-card>
  </div>
</template>

<script>
import articleApi from '@/api/article';
import categoryApi from '@/api/category';
import tagApi from '@/api/tag';
import { formatDate, STATUS_MAP } from '@/utils/format';

export default {
  name: 'ArticleList',
  data() {
    return {
      loading: false,
      list: [],
      total: 0,
      page: 1,
      pageSize: 10,
      selection: [],
      filters: {
        keyword: '', status: '', categoryId: null, tagId: null,
      },
      categories: [],
      tags: [],
      statusMap: STATUS_MAP,
    };
  },
  computed: {
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    canCategory() {
      return this.perms.includes('*') || this.perms.includes('category:list');
    },
    canTag() {
      return this.perms.includes('*') || this.perms.includes('tag:list');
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
    this.loadArticles();
    if (this.canCategory) this.loadCategories();
    if (this.canTag) this.loadTags();
  },
  methods: {
    formatDate,
    async loadArticles() {
      this.loading = true;
      try {
        const params = {
          page: this.page,
          pageSize: this.pageSize,
          keyword: this.filters.keyword || undefined,
          status: this.filters.status || undefined,
          categoryId: this.filters.categoryId || undefined,
          tagId: this.filters.tagId || undefined,
        };
        const data = await articleApi.list(params);
        this.list = data.list;
        this.total = data.total;
      } catch {
        // 拦截器已提示
      } finally {
        this.loading = false;
      }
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
    search() {
      this.page = 1;
      this.loadArticles();
    },
    reset() {
      this.filters = {
        keyword: '', status: '', categoryId: null, tagId: null,
      };
      this.page = 1;
      this.loadArticles();
    },
    onSizeChange(size) {
      this.pageSize = size;
      this.page = 1;
      this.loadArticles();
    },
    onPageChange(page) {
      this.page = page;
      this.loadArticles();
    },
    onSelectionChange(rows) {
      this.selection = rows;
    },
    editArticle(row) {
      if (!(this.perms.includes('*') || this.perms.includes('article:update'))) return;
      this.$router.push(`/articles/${row.id}/edit`);
    },
    publishLabel(row) {
      if (row.status === 'published') return '撤回';
      if (row.status === 'archived') return '恢复草稿';
      return '发布';
    },
    async togglePublish(row) {
      try {
        if (row.status === 'published' || row.status === 'archived') {
          await this.$confirm(
            row.status === 'published' ? '确定撤回为草稿吗？' : '确定恢复为草稿吗？',
            '状态变更',
            { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' },
          );
          await articleApi.setStatus(row.id, { status: 'draft' });
        } else {
          await articleApi.setStatus(row.id, { status: 'published' });
        }
        this.$message.success('状态已更新');
        this.loadArticles();
      } catch {
        // 取消或接口报错
      }
    },
    async toggleTop(row) {
      try {
        await articleApi.setTop(row.id, row.isTop ? 0 : 1);
        this.$message.success(row.isTop ? '已取消置顶' : '已置顶');
        this.loadArticles();
      } catch {
        // 拦截器已提示
      }
    },
    async removeArticle(row) {
      try {
        await this.$confirm(`确定删除《${row.title}》吗？删除后可在数据库恢复（软删除）。`, '删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        });
        await articleApi.remove(row.id);
        this.$message.success('文章已删除');
        if (this.list.length === 1 && this.page > 1) this.page -= 1;
        this.loadArticles();
      } catch {
        // 取消或接口报错
      }
    },
    async batchDelete() {
      if (!this.selection.length) return;
      try {
        await this.$confirm(`确定删除选中的 ${this.selection.length} 篇文章吗？`, '批量删除', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        });
        const ids = this.selection.map((row) => row.id);
        await Promise.all(ids.map((id) => articleApi.remove(id)));
        this.$refs.table.clearSelection();
        this.$message.success(`已删除 ${ids.length} 篇文章`);
        this.loadArticles();
      } catch {
        // 取消或接口报错
      }
    },
  },
};
</script>