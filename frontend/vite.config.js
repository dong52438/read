import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  // 加载环境变量
  const env = loadEnv(mode, process.cwd(), '')
  const useTunnel = env.VITE_USE_TUNNEL === 'true'
  const apiBaseUrl = env.VITE_API_BASE_URL || 'http://localhost:3000'

  return {
    plugins: [vue()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      // 允许所有主机访问（内网穿透需要）
      allowedHosts: true,
      // 内网穿透模式下不使用代理，直接请求公网地址
      proxy: useTunnel ? undefined : {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true
        },
        '/uploads': {
          target: 'http://localhost:3000',
          changeOrigin: true
        }
      }
    }
  }
})
