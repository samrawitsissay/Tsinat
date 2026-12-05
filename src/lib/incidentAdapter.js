
export function createIncident(message, result, platform) {
  return {
    id: crypto.randomUUID(),

    category: result.category ?? result.cat ?? 'unknown',

    risk_level: normalizeRisk(result.level),

    platform: platform ?? 'unknown',

    explanation: result.why ?? '',

    detected_at: new Date().toISOString(),
  }
}

function normalizeRisk(level) {
  const value = String(level ?? '').toLowerCase()

  if (value === 'critical') return 'critical'
  if (value === 'high') return 'high'
  if (value === 'medium' || value === 'concerning') {
    return 'medium'
  }

  return 'low'
}
