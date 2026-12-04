<template>
  <div class="upload-image">
    <el-upload
      action="#"
      :show-file-list="false"
      :http-request="doUpload"
      :before-upload="beforeUpload"
      :accept="accept"
      drag
      class="upload-inner"
    >
      <div class="upload-box" :style="{ width: width, height: height }">
        <img v-if="value" :src="value" alt="preview">
        <template v-else>
          <i v-if="!loading" class="el-icon-plus" style="font-size:22px;"></i>
          <i v-else class="el-icon-loading" style="font-size:22px;"></i>
        </template>
      </div>
    </el-upload>
    <div class="upload-tip">
      {{ tip }}
      <el-button v-if="value" type="text" size="mini" class="danger-text" @click="$emit('input', '')">移除</el-button>
    </div>
  </div>
</template>

<script>
import mediaApi from '@/api/media';

export default {
  name: 'UploadImage',
  props: {
    value: { type: String, default: '' },
    width: { type: String, default: '148px' },
    height: { type: String, default: '96px' },
    tip: { type: String, default: '支持 JPG / PNG / GIF / WEBP，单文件不超过 10MB' },
    accept: { type: String, default: 'image/jpeg,image/png,image/gif,image/webp' },
  },
  data() {
    return { loading: false };
  },
  methods: {
    beforeUpload(file) {
      if (!this.accept.split(',').includes(file.type)) {
        this.$message.error('不支持的图片类型');
        return false;
      }
      if (file.size > 10 * 1024 * 1024) {
        this.$message.error('图片不能超过 10MB');
        return false;
      }
      return true;
    },
    async doUpload(options) {
      this.loading = true;
      try {
        const data = await mediaApi.upload(options.file);
        this.$emit('input', data.url);
        options.onSuccess && options.onSuccess(data);
        this.$message.success('上传成功');
      } catch (err) {
        options.onError && options.onError(err);
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>