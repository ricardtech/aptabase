import { onMounted, onUnmounted } from 'vue'

/**
 * Executa atualização periódica enquanto a aba estiver visível,
 * limpando o timer automaticamente ao desmontar o componente.
 */
export function useAutoRefresh(
  fn: () => void | Promise<void>,
  intervalMs: number,
  enabled?: () => boolean
) {
  let timer: number | undefined

  onMounted(() => {
    timer = window.setInterval(() => {
      if (document.hidden) return
      if (enabled && !enabled()) return
      void fn()
    }, intervalMs)
  })

  onUnmounted(() => {
    if (timer !== undefined) {
      clearInterval(timer)
      timer = undefined
    }
  })
}
