import axios from 'axios'

// 创建 axios 实例
const api = axios.create({
  // 生产环境使用同源相对路径，由 Nginx/Vite 代理到后台，避免暴露后台真实地址。
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000
})

// ✅ 递归去除对象或数组里字符串的首尾空格
const trimData = (data) => {
  if (typeof data === 'string') {
    return data.trim()
  }
  if (Array.isArray(data)) {
    return data.map(item => trimData(item))
  }
  if (typeof data === 'object' && data !== null) {
    const newData = {}
    for (const key in data) {
      newData[key] = trimData(data[key])
    }
    return newData
  }
  return data
}

// 请求拦截器 - 添加 token 并清理首尾空格
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    
    // ✅ 自动清理 GET 参数（params）中的空格
    if (config.params) {
      config.params = trimData(config.params)
    }
    
    // ✅ 自动清理 POST/PUT 等 Body 数据中的空格
    if (config.data && typeof config.data === 'object') {
      config.data = trimData(config.data)
    }
    
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截器 - 处理错误
api.interceptors.response.use(
  (response) => {
    const renewedToken = response.headers?.['x-renewed-token']
    if (renewedToken) localStorage.setItem('token', renewedToken)
    const data = response.data
    if (data.code !== 0) {
      return Promise.reject(data)
    }
    return data
  },
  (error) => {
    const responseData = error.response?.data || {}
    const authMessage = String(responseData.message || responseData.error || '')
    // 业务接口也可能使用 401（例如第三方账号凭证失效），只有后台 JWT
    // 明确失效时才清理登录态，避免误跳转到登录页。
    const isAuthFailure = error.response?.status === 401 && (
      /token|未授权|认证/.test(authMessage.toLowerCase())
    )
    if (isAuthFailure) {
      localStorage.removeItem('token')
      localStorage.removeItem('userInfo')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// 导入各个模块
import auth from './auth'
import whatsapp from './whatsapp'
import user from './user'

// 导出 api 实例（默认导出）
export default api

// 命名导出各个模块
export { auth, whatsapp, user }
export { default as broadcast } from './broadcast'
export { default as chat } from './chat'
export { default as nurture } from './nurture'
