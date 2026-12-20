export const getErrorMessage = (error, fallback = '操作失败') => {
  if (!error) return fallback
  if (typeof error === 'string') return error
  const responseMessage = error.response?.data?.message || error.response?.data?.error
  if (responseMessage) return responseMessage
  return error.message || fallback
}
