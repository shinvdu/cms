<template>
  <div class="rich-editor">
    <Toolbar :editor="editor" :default-config="toolbarConfig" mode="default" />
    <Editor
      v-model="html"
      :default-config="editorConfig"
      mode="default"
      @onCreated="onCreated"
    />
  </div>
</template>

<script>
import { Editor, Toolbar } from '@wangeditor/editor-for-vue';
import '@wangeditor/editor/dist/css/style.css';
import mediaApi from '@/api/media';

export default {
  name: 'RichEditor',
  components: { Editor, Toolbar },
  props: {
    value: { type: String, default: '' },
    placeholder: { type: String, default: '请输入内容…' },
  },
  data() {
    return {
      editor: null,
      toolbarConfig: {
        excludeKeys: ['fullScreen', 'insertVideo', 'uploadVideo', 'group-video'],
      },
      editorConfig: {
        placeholder: this.placeholder,
        MENU_CONF: {
          uploadImage: {
            allowedFileTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
            maxFileSize: 10 * 1024 * 1024,
            async customUpload(file, insertFn) {
              try {
                const data = await mediaApi.upload(file);
                insertFn(data.url, data.originalName, data.url);
              } catch {
                // 错误提示已由 http 拦截器统一处理
              }
            },
          },
        },
      },
    };
  },
  computed: {
    html: {
      get() {
        return this.value;
      },
      set(val) {
        this.$emit('input', val);
      },
    },
  },
  beforeDestroy() {
    if (this.editor) {
      this.editor.destroy();
      this.editor = null;
    }
  },
  methods: {
    onCreated(editor) {
      this.editor = Object.seal(editor);
    },
    getHtml() {
      return this.editor ? this.editor.getHtml() : this.value;
    },
  },
};
</script>