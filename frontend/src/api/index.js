import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error)
    return Promise.reject(error)
  }
)

export const fileApi = {
  getFiles: (params = {}) => api.get('/files', { params }),
  getFile: (id) => api.get(`/files/${id}`),
  uploadFile: (formData, onUploadProgress) => 
    api.post('/files', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress
    }),
  updateFile: (id, data) => api.put(`/files/${id}`, data),
  deleteFile: (id) => api.delete(`/files/${id}`)
}

export const tagApi = {
  getTags: () => api.get('/tags'),
  createTag: (data) => api.post('/tags', data),
  updateTag: (id, data) => api.put(`/tags/${id}`, data),
  deleteTag: (id) => api.delete(`/tags/${id}`)
}

export const settingsApi = {
  getSettings: () => api.get('/settings'),
  updateSettings: (data) => api.put('/settings', data),
  getStorageInfo: () => api.get('/storage')
}

export default api
