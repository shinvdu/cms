<template>
  <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f4f7fb;">
    <div style="text-align:center;padding:40px;">
      <div style="font-size:110px;line-height:1;font-weight:800;color:#2563eb;letter-spacing:-4px;">404</div>
      <h2 style="margin:16px 0 8px;color:#0f172a;">页面不存在</h2>
      <p style="margin:0 0 24px;color:#8a94a6;font-size:14px;">您访问的页面不存在，或没有访问权限。</p>
      <el-button type="primary" icon="el-icon-back" @click="$router.replace('/dashboard')">返回仪表盘</el-button>
      <el-button icon="el-icon-user" @click="$router.replace('/login')">重新登录</el-button>
    </div>
  </div>
</template>

<script>
export default {
  name: 'NotFoundPage',
};
</script>