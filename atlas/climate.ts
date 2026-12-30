export const conditions = ['clear','rain','snow'] as const
export type Weather = typeof conditions[number]

export function climate(search: string) {
  const query = new URLSearchParams(search)
  const weather = conditions.find(w=>w===query.get('weather')) ?? 'clear'
  return { weather, night:query.get('night')==='1' }
}

export function cycle(weather: Weather) {
  return conditions[(conditions.indexOf(weather)+1)%conditions.length]
}
