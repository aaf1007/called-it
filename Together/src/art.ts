interface ArtWindow {
  calledItArt?: Record<string, string>
}

export function art(name: string): string {
  const images = (globalThis as ArtWindow).calledItArt
  return images?.[name] ?? ""
}
