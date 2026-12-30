// 真机养号（养号容器 + 新号容器）API
import api from './index'

const getTasks = (params) => api.get('/device-nurture/tasks', { params })
const getTaskDetail = (id) => api.get(`/device-nurture/tasks/${id}`)
const createTask = (data) => api.post('/device-nurture/tasks', data)
const startTask = (id) => api.post(`/device-nurture/tasks/${id}/start`)
const pauseTask = (id) => api.post(`/device-nurture/tasks/${id}/pause`)
const resumeTask = (id) => api.post(`/device-nurture/tasks/${id}/resume`)
const stopTask = (id) => api.post(`/device-nurture/tasks/${id}/stop`)
const deleteTask = (id) => api.delete(`/device-nurture/tasks/${id}`)
const getPairings = (id, params) => api.get(`/device-nurture/tasks/${id}/pairings`, { params })
const getSessions = (id, params) => api.get(`/device-nurture/tasks/${id}/sessions`, { params })
const getMessages = (sessionId, params) => api.get(`/device-nurture/sessions/${sessionId}/messages`, { params })

export default {
  getTasks, getTaskDetail, createTask, startTask, pauseTask, resumeTask, stopTask, deleteTask,
  getPairings, getSessions, getMessages,
}

export {
  getTasks, getTaskDetail, createTask, startTask, pauseTask, resumeTask, stopTask, deleteTask,
  getPairings, getSessions, getMessages,
}
