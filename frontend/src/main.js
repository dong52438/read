import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import './select-fix.css'
import App from './App.vue'
import router from './router'

// 导入所有主题样式
import './themes/ink-pink.css'
import './themes/blue-white.css'
import './themes/dark-ink.css'
import './themes/gold-black.css'

const app = createApp(App)
app.use(ElementPlus)
app.use(router)
app.mount('#app')
