
import api from './index'

export default {
  list: (params) => api.get('/users', { params }),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  roles: () => api.get('/system/roles'),
  updateRole: (id, data) => api.put(`/system/roles/${id}`, data),
  menus: () => api.get('/system/menus'),
  permissions: () => api.get('/system/permissions')
}
