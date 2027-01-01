import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** 单文件构建中移除 Layui 字体里仅旧 IE/旧 Safari 使用的 SVG 备份，现代浏览器使用内联 woff2。 */
function dropLegacySvgFont(singlefile: boolean) {
  return {
    name: 'drop-legacy-svg-font',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (!singlefile || !id.replaceAll('\\', '/').endsWith('/layui/dist/css/layui.css')) return null
      const next = code.replace(/,\s*url\([^)]*iconfont\.svg[^)]*\)\s*format\(['"]svg['"]\)/g, '')
      return next === code ? null : { code: next, map: null }
    },
  }
}

export default defineConfig(({ mode }) => {
  const singlefile = mode === 'singlefile'
  return {
    // 默认根路径（Cloudflare）；GitHub Pages 构建时由 VITE_BASE=/henau-leave-system/ 指定子路径
    base: singlefile ? './' : process.env.VITE_BASE || '/',
    plugins: [dropLegacySvgFont(singlefile), vue(), ...(singlefile ? [viteSingleFile()] : [])],
    publicDir: singlefile ? false : 'public',
    build: singlefile ? { outDir: 'dist-single' } : {},
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
    },
  }
})
