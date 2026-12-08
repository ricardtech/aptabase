const regionNames = new Intl.DisplayNames(['pt-BR'], { type: 'region' })

export function getCountryName(code?: string | null): string {
  const c = (code || '').trim().toUpperCase()
  if (!c || c === 'XX' || c === 'UNKNOWN') return 'Desconhecido'
  if (c.length === 2) {
    try {
      return regionNames.of(c) || c
    } catch {
      return c
    }
  }
  return code || 'Desconhecido'
}

export function getCountryFlagUrl(code?: string | null): string {
  const c = (code || '').trim().toLowerCase()
  if (c.length !== 2 || c === 'xx') return ''
  return `https://flagcdn.com/w40/${c}.png`
}
