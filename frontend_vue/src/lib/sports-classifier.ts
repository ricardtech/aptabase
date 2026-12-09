const CHANNEL_KEYS = new Set([
  'canal',
  'nome do canal',
  '📺 canal',
  'canal transmissão',
  'canal transmissao',
  'canal de jogo',
  'canal jogo',
  'canal do jogo',
])

const VOLEI_KEYWORDS = [
  'vôlei',
  'volei',
  'superliga',
  'vnl',
  'sada cruzeiro',
  'praia clube',
  'minas tênis',
  'minas tenis',
  'osasco',
  'sesi bauru',
  'joinville vôlei',
  'dentil',
]

const SPORTS_CHANNEL_KEYWORDS = [
  'premiere',
  'sportv',
  'espn',
  'cazétv',
  'cazetv',
  'combate',
  'bandsports',
  'band sports',
  'nosso futebol',
  'tnt sports',
  'fox sports',
  'canal goat',
  'conmebol',
  'dazn',
  'nba league',
  'ufc fight',
  'nfl network',
  'paramount+ esportes',
  'paramount esportes',
]

const CHAMPIONSHIP_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bbrasileir[aã]o\b|\bs[eé]rie\s*[ab]\b/i, label: 'Brasileirão' },
  { pattern: /\blibertadores\b/i, label: 'Copa Libertadores' },
  { pattern: /\bsul-?americana\b/i, label: 'Copa Sul-Americana' },
  { pattern: /\bcopa do brasil\b/i, label: 'Copa do Brasil' },
  { pattern: /\bchampions(\s+league)?\b/i, label: 'UEFA Champions League' },
  { pattern: /\bpremier\s+league\b/i, label: 'Premier League' },
  { pattern: /\bla\s+liga\b/i, label: 'La Liga' },
  { pattern: /\bpaulist[aã]o\b/i, label: 'Campeonato Paulista' },
  { pattern: /\bcarioca\b/i, label: 'Campeonato Carioca' },
  { pattern: /\bsuperliga\b/i, label: 'Superliga de Vôlei' },
  { pattern: /\bvnl\b|liga das na[cç][oõ]es/i, label: 'VNL (Liga das Nações)' },
  { pattern: /\bnba\b/i, label: 'NBA' },
  { pattern: /\bufc\b/i, label: 'UFC' },
  { pattern: /\bf1\b|f[oó]rmula\s*1/i, label: 'Fórmula 1' },
]

export function isChannelPropertyKey(key: string): boolean {
  return CHANNEL_KEYS.has(key.toLowerCase().trim())
}

export function isMatchTitle(val: string): boolean {
  const trimmed = val.trim()
  const lower = trimmed.toLowerCase()
  if (!trimmed || lower.startsWith('xxx:') || lower.startsWith('xxx ')) return false
  if (/\b\d{1,2}[:h]\d{2}\b.*(\s+[x×]\s+|\s+vs\.?\s+)/i.test(trimmed)) return true
  if (/^[A-Za-zÀ-ÿ0-9\s.'-]{2,}\s+(?:[x×]|vs\.?)\s+[A-Za-zÀ-ÿ0-9\s.'-]{2,}(?:\s*\[\d+\])?$/i.test(trimmed)) {
    return true
  }
  return false
}

export function isVoleiText(val: string): boolean {
  const lower = val.toLowerCase()
  return VOLEI_KEYWORDS.some((kw) => lower.includes(kw))
}

export function isSportsChannel(val: string): boolean {
  const lower = val.toLowerCase().trim()
  if (!lower || lower.startsWith('xxx:') || lower.startsWith('xxx ')) return false
  if (SPORTS_CHANNEL_KEYWORDS.some((kw) => lower.includes(kw))) return true
  if (/\b(jogo|partida|futebol|v[oô]lei|ao vivo)\b/i.test(lower) && isMatchTitle(val)) return true
  return false
}

export function extractChampionship(val: string): string | null {
  for (const { pattern, label } of CHAMPIONSHIP_PATTERNS) {
    if (pattern.test(val)) return label
  }
  return null
}

export function isValidMediaTitle(val: string): boolean {
  if (!val) return false
  const trimmed = val.trim()
  const lower = trimmed.toLowerCase()
  if (!trimmed || lower === 'null' || lower === 'undefined' || lower === 'sem título') return false
  if (
    [
      'vídeo',
      'video',
      'série',
      'serie',
      'séries',
      'series',
      'filme',
      'filmes',
      'episódio',
      'episodio',
      'conteúdo desconhecido',
      'conteudo desconhecido',
      'geral',
      'desconhecido',
      'tipo',
      'categoria',
      'campeonatos esportivos',
      'esportes',
      'vôlei ao vivo',
    ].includes(lower)
  ) {
    return false
  }
  if (/^https?:\/\//i.test(trimmed)) return false
  if (/\.(m3u8|ts|mpd|mp4|mkv|avi)(\?.*)?$/i.test(trimmed)) return false
  if (/:\/\//i.test(trimmed)) return false
  if (/\/(live|movie|series)\//i.test(trimmed)) return false
  return true
}

export function hasStreamingTelemetry(
  appCategory: string,
  appName: string,
  propsList: Array<{ stringKey?: string }>,
  eventsList: Array<{ name?: string }>,
): boolean {
  if (appCategory !== 'android') return false
  const nameLower = (appName || '').toLowerCase()
  if (/(play\s*max|playmax|ibo|youtivi|max\s*vision|iptv)/i.test(nameLower)) return true
  const hasStreamProp = propsList.some((p) => {
    const k = (p.stringKey || '').toLowerCase().trim()
    return ['canal', 'nome do canal', '📺 canal', 'série', 'serie', 'título da série', 'nome da série', 'filme', 'título do filme', 'nome do filme', 'stream url', 'stream_url'].includes(k)
  })
  if (hasStreamProp) return true
  return eventsList.some((e) => /(reproduzir\s+(canal|filme|série|serie|episódio|episodio)|play_(channel|movie|series))/i.test(e.name || ''))
}
