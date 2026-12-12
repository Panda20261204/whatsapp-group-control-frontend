import { defineStore } from 'pinia'

const defaults = {
  theme: 'light',
  primary: '#5b7cfa',
  gray: false,
  colorWeak: false,
  showLogo: true,
  menuPosition: 'left',
  menuCollapsed: false,
}
const savedSettings = JSON.parse(localStorage.getItem('ui-settings') || '{}')

export const useSettingsStore = defineStore('ui-settings', {
  state: () => ({ ...defaults, ...savedSettings, menuPosition: savedSettings.menuPosition === 'top' ? 'top' : 'left' }),
  actions: {
    apply() {
      const dark = this.theme === 'dark' || (this.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.classList.toggle('gray-mode', this.gray)
      document.documentElement.classList.toggle('color-weak-mode', this.colorWeak)
      document.documentElement.style.setProperty('--primary', this.primary)
      document.documentElement.style.setProperty('--brand', this.primary)
      document.documentElement.style.setProperty('--brand-dark', this.primary)
      document.documentElement.style.setProperty('--primary-light', `${this.primary}18`)
      localStorage.setItem('ui-settings', JSON.stringify(this.$state))
    },
    reset() {
      Object.assign(this, defaults)
      this.apply()
    },
  },
})
