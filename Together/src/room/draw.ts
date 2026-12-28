// Path artwork only. Player and pet names are rendered separately as DOM text.
export const ink = "#38272b"
export const cream = "#fffaf0"
export const coral = "#ff6555"
export const gold = "#ffca49"

export function shape(d: string, fill: string, edge = ink, weight = 2): string {
  return `<path d="${d}" fill="${fill}" stroke="${edge}" stroke-width="${weight}"/>`
}
export function fill(d: string, color: string): string {
  return shape(d, color, "none")
}
export function line(d: string, color = ink, weight = 2): string {
  return shape(d, "none", color, weight)
}
export function oval(x: number, y: number, rx: number, ry: number, color: string, edge = "none", weight = 2): string {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${edge}" stroke-width="${weight}"/>`
}
export function box(x: number, y: number, w: number, h: number, radius: number, color: string, edge = "none", weight = 2): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}" stroke="${edge}" stroke-width="${weight}"/>`
}
export function at(x: number, y: number, art: string, transform = ""): string {
  return `<g transform="translate(${x} ${y}) ${transform}">${art}</g>`
}
export function group(name: string, art: string): string {
  return `<g class="${name}">${art}</g>`
}
export function repeat(count: number, draw: (i: number) => string): string {
  return Array.from({ length: count }, (_, i) => draw(i)).join("")
}
export function heart(x: number, y: number, size: number, color = coral, edge = ink): string {
  return at(x, y, shape("M0 -5C-10 -17 -17 -2 0 10C17 -2 10 -17 0 -5Z", color, edge, 1.7), `scale(${size})`)
}
export function star(x: number, y: number, size: number, color = gold): string {
  return at(x, y, fill("M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10", color), `scale(${size})`)
}
export function flower(x: number, y: number, size: number, color = cream, center = "#ffba30"): string {
  return at(x, y, fill("M0 -5C5 -16 13 -8 6 -3C17 -3 13 7 6 4C10 13 -1 15 -1 6C-6 15 -13 7 -6 2C-16 3 -14 -8 -5 -5C-11 -15 1 -16 0 -5Z", color) +
    oval(0, 0, 4.6, 4.4, center), `scale(${size})`)
}
export function svg(viewBox: string, art: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art}</svg>`
}
