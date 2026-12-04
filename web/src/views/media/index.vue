<template>
  <div>
    <div class="page-head">
      <div>
        <h2>媒体库</h2>
        <div class="sub">共 {{ total }} 个文件 · 单文件上限 10MB · 支持图片 / PDF / ZIP</div>
      </div>
      <el-upload
        v-perm="'media:upload'"
        action="#"
        multiple
        :show-file-list="false"
        :http-request="uploadFile"
        :before-upload="beforeUpload"
        accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,application/zip"
      >
        <el-button type="primary" icon="el-icon-upload2" :loading="uploading">上传文件</el-button>
      </el-upload>
    </div>

    <el-card shadow="never">
      <div class="table-toolbar">
        <el-input
          v-model="keyword"
          prefix-icon="el-icon-search"
          placeholder="搜索文件名"
          clearable
          style="width:240px;"
          @keyup.enter.native="search"
          @clear="search"
        />
        <span class="total-hint">正在上传 {{ uploadingCount }} 个文件</span>
      </div>

      <div v-loading="loading">
        <div v-if="list.length" class="media-grid">
          <div v-for="item in list" :key="item.id" class="media-item">
            <div class="media-thumb">
              <img v-if="isImage(item.mime)" :src="item.url" :alt="item.originalName">
              <i v-else :class="fileIcon(item.mime)"></i>
            </div>
            <div class="media-meta">
              <div class="media-name" :title="item.originalName">{{ item.originalName }}</div>
              <div class="media-sub">
                {{ formatSize(item.size) }}
                <span v-if="item.width"> · {{ item.width }}×{{ item.height }}</span>
                · {{ formatDate(item.createdAt, 'MM-DD') }}
              </div>
            </div>
            <div class="media-actions">
              <el-tooltip content="复制 URL" placement="top">
                <el-button icon="el-icon-copy-document" circle size="mini" @click="copyUrl(item)" />
              </el-tooltip>
              <el-tooltip v-if="canDelete" content="删除" placement="top">
                <el-button icon="el-icon-delete" circle size="mini" @click="remove(item)" />
              </el-tooltip>
            </div>
          </div>
        </div>
        <el-empty v-else description="暂无媒体文件" :image-size="120" />
      </div>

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
  </div>
</template>

<script>
import mediaApi from '@/api/media';
import {
  formatDate, formatSize, isImage, copyText,
} from '@/utils/format';

export default {
  name: 'MediaPage',
  data() {
    return {
      loading: false,
      uploading: false,
      uploadingCount: 0,
      list: [],
      total: 0,
      page: 1,
      pageSize: 12,
      keyword: '',
    };
  },
  computed: {
    perms() {
      return this.$store.getters['user/perms'] || [];
    },
    canDelete() {
      return this.perms.includes('*') || this.perms.includes('media:delete');
    },
  },
  created() {
    this.loadList();
  },
  methods: {
    formatDate,
    formatSize,
    isImage,
    fileIcon(mime) {
      if (mime === 'application/pdf') return 'el-icon-document';
      if (mime === 'application/zip') return 'el-icon-folder-opened';
      return 'el-icon-picture';
    },
    async loadList() {
      this.loading = true;
      try {
        const data = await mediaApi.list({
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
    search() {
      this.page = 1;
      this.loadList();
    },
    onPageChange(page) {
      this.page = page;
      this.loadList();
    },
    beforeUpload(file) {
      if (file.size > 10 * 1024 * 1024) {
        this.$message.error(`${file.name} 超过 10MB`);
        return false;
      }
      return true;
    },
    async uploadFile(options) {
      this.uploading = true;
      this.uploadingCount += 1;
      try {
        const data = await mediaApi.upload(options.file);
        options.onSuccess && options.onSuccess(data);
        this.$message.success(`${data.originalName} 上传成功`);
        this.loadList();
      } catch (err) {
        options.onError && options.onError(err);
      } finally {
        this.uploadingCount -= 1;
        this.uploading = this.uploadingCount > 0;
      }
    },
    async copyUrl(item) {
      const url = `${window.location.origin}${item.url}`;
      try {
        await copyText(url);
        this.$message.success('已复制：' + url);
      } catch {
        this.$message.info('URL：' + url);
      }
    },
    async remove(item) {
      try {
        await this.$confirm(`确定删除文件「${item.originalName}」吗？`, '删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
        });
        await mediaApi.remove(item.id);
        this.$message.success('文件已删除');
        if (this.list.length === 1 && this.page > 1) this.page -= 1;
        this.loadList();
      } catch {
        // 取消或接口报错（如被引用时会提示）
      }
    },
  },
};
</script>