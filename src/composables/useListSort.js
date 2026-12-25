import { ref } from 'vue'

export function useListSort(onChange, options = {}) {
  const fieldKey = options.fieldKey || 'sort_field'
  const orderKey = options.orderKey || 'sort_order'
  const sortField = ref('')
  const sortOrder = ref('')

  const handleSortChange = ({ prop, order, column }) => {
    const field = String(prop || column?.property || column?.columnKey || '').trim()
    if (!order || !field) {
      sortField.value = ''
      sortOrder.value = ''
      if (typeof onChange === 'function') onChange()
      return
    }
    sortField.value = field
    sortOrder.value = order === 'ascending' ? 'asc' : 'desc'
    if (typeof onChange === 'function') onChange()
  }

  const sortParams = () => sortField.value && sortOrder.value
    ? { [fieldKey]: sortField.value, [orderKey]: sortOrder.value }
    : {}

  return { sortField, sortOrder, handleSortChange, sortParams }
}
