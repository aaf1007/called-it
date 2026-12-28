// The pond, paths and controls share a 400 × 560 coordinate system. The
// flowers and fireflies live in square viewports so they keep their shape.
function repeat(count: number, draw: (i: number) => string): string {
  return Array.from({ length: count }, (_, i) => draw(i)).join("")
}

const sparkle = '<path d="M0-6Q.6-.8 4.5 0 .7.7 0 6-.9.8-4.5 0-1-.7 0-6Z"/>'

function frond(x: number, y: number, tilt: number, size: number, color: string): string {
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${size})" fill="${color}">
    <path d="M0 0Q-7-36 4-63" stroke="${color}" stroke-width="2.3" fill="none"/>
    ${repeat(5, i => `<path transform="translate(${-2 + i * i * .16} ${-10 - i * 10}) scale(${1 - i * .1})"
      d="M0 0Q-17-1-18-15-5-14 0 0Q6-17 20-18 16-3 0 0"/>`)}
    <path d="M2-57Q-1-70 11-77 14-64 2-57Z"/>
  </g>`
}

function daisy(x: number, y: number, size: number, light: string, dark: string): string {
  return `<g transform="translate(${x} ${y}) scale(${size}) rotate(${x % 37})">
    <g fill="${dark}" stroke="#241b49" stroke-width=".8">
      ${repeat(7, i => `<path transform="rotate(${i * 360 / 7})" d="M0 2Q-12-10-6-19C1-25 10-17 7-10Q5-3 0 2"/>`)}
    </g>
    <g fill="${light}">${repeat(7, i => `<path transform="rotate(${i * 360 / 7})" d="M-4-9C-12-23 8-25 6-12Q4-18 1-11Q1-19-4-9"/>`)}</g>
    <circle r="7" fill="#e78358"/><ellipse rx="6" ry="4.8" cy="-1.5" fill="#ffce71"/>
    <path stroke-linecap="round" stroke-width="2" stroke="#fff6ae" d="M-3-3h.2M1-4h.2M0-1h.2"/>
  </g>`
}

function bank(right: boolean): string {
  const stems = right ? "#36788b" : "#33838b"
  return `<g transform="${right ? "translate(400 0) scale(-1 1)" : "translate(0 0)"}">
    <path fill="#111e43" d="M0 94Q25 129 11 186T17 273Q4 308 15 360Q-1 447 36 493L64 560H0Z"/>
    ${frond(-7, 163, right ? 29 : 24, .88, "#2a4264")}
    ${frond(0, 200, 22, .67, "#355484")}
    ${frond(-7, right ? 258 : 295, 22, .96, "#235075")}
    ${frond(-5, right ? 380 : 346, 14, 1.1, "#213e65")}
    ${frond(-2, 476, 15, .82, "#2d6071")}
    <g transform="translate(0 ${right ? 0 : 23})">
      <path stroke="${stems}" fill="none" stroke-width="2" d="M-3 392Q-1 344 16 316M-5 217Q17 200 17 176M-4 463Q27 398 8 384M-1 300Q24 267 10 242"/>
      <path fill="#388589" d="M8 333q6-18 18-9-6 10-18 9M11 269q9-19 15-9-1 10-15 9M11 198q-7-11-13-3 7 7 13 3"/>
      ${daisy(16, right ? 180 : 178, .4, "#fac6dd", "#df6ba0")}
      ${daisy(10, 242, right ? .54 : .36, "#ccc3fe", "#906ac9")}
      ${daisy(16, 316, right ? .36 : .48, "#ffcfac", "#ed7995")}
      ${daisy(9, 384, right ? .4 : .62, "#ffa6b4", "#bd5891")}
    </g>
    <path fill="#102140" d="M0 411q17 21 14 51 13-26 17-24 3 36-9 51 32-18 42 3 27 7 44 34 33-29 102 11v26H0Z"/>
    <g fill="#1c5060">
      <path d="M0 486q64-11 84 64Q15 555 0 486M60 555q10-56 67-58-9 46-67 58M7 511Q-1 460 37 448q0 40-30 63"/>
      <path d="M89 558q48-41 87-25-21 28-87 25"/>
    </g>
    ${frond(58, 557, -16, 1, "#326674")}
    ${frond(95, 563, 41, .95, "#1d3858")}
    ${frond(-12, 542, 21, 1.3, "#2a7376")}
    ${daisy(19, 505, right ? .71 : 1.02, right ? "#e1cafa" : "#ffb19e", right ? "#9662bb" : "#ef6a85")}
    ${daisy(right ? 69 : 55, 526, right ? .93 : .6, "#ffc3cf", "#e86b99")}
    ${daisy(115, 525, .33, "#fff8c8", "#ebab76")}
    ${right ? "" : `<g transform="translate(83 524) rotate(-12)" stroke="#261f48" stroke-width="1.7" stroke-linejoin="round">
      <path fill="#ffe8bc" d="M-3-12Q-1-6-7 4 1 9 8 4L3-13Z"/>
      <path fill="#df6479" d="M-16-10Q-10-29 1-27 10-26 15-11C13-3-17-4-16-10Z"/>
      <path fill="#fff7c3" stroke="none" d="M-9-14a3 3 0 1 0 0-6 3 3 0 0 0 0 6M0-20a2.6 2.6 0 1 0 0-5.2A2.6 2.6 0 0 0 0-20M6-11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7"/>
    </g>`}
    <path fill="#101932" d="M0 513q18 3 25 19 12-16 20-15 4 16-8 26 46-19 73 0 10-6 22-6 11 0 28 7 28-12 63 1v15H0Z"/>
  </g>`
}

const cottage = `<g transform="translate(321 112)" stroke-linejoin="round" stroke-linecap="round">
  <path fill="#313160" d="M-53 2q-16-21 1-36 6-18 12-16 10-1 10 15 21 17 5 39m42-7Q13-24 31-27 33-46 45-46 56-47 55-26 70-11 55 7Z"/>
  <path d="M-43-28v36m86-43V8m-84-26-7-6M43-15l9-9" fill="none" stroke="#182144" stroke-width="2.6"/>
  <path d="M-28 5l4-29 44 1 4 29Z" fill="#b37381" stroke="#30224c" stroke-width="2"/>
  <path d="M7-25l-2 29H-25l1-26Z" fill="#ffc997"/>
  <path d="M-28-19Q-23-50-5-47q14-6 23 9 6 7 12 19l-3 4q-6 2-10-3-10 5-14-1-8 5-12 2-9 4-12-1-8 3-7-1" fill="#b84b70" stroke="#33254f" stroke-width="2"/>
  <path fill="#ff926f" d="M-27-21q5-26 24-25 14-4 21 9-12-8-28-2-12 7-17 18"/>
  <path d="M-5-46q-9-13 2-17 5 3 1 8l-1 7Q3-61 20-56 13-44-5-46" fill="#499789" stroke="#312a56" stroke-width="2"/>
  <path d="M-8-26q4-11 15-7 6 6 1 11-7 3-15 0Z" fill="#783e65"/>
  <g fill="#fff193" stroke="#6b3b61" stroke-width="1.6">
    <circle cx="0" cy="-27" r="4.8"/>
    <path d="M-18 4V-6a5 5 0 0 1 10 0V4Zm17-16h6v7h-6Zm13 1h6v7h-6Z"/>
  </g>
  <path d="M0-31v8m-4-4h8" stroke="#9c5365"/>
  <circle cx="0" cy="-27" r="20" fill="url(#gp-light)"/>
  <circle cx="-12" cy="-4" r="22" fill="url(#gp-light)"/>
  <path d="M-94 8Q-60 5-53-4q13-10 29 1l5 5 15-1 8-5q13-4 17 2 12-17 29-6 9-6 44 0v20H-94Z" fill="#15365a"/>
  <path d="M-13 1q-2 4-9 5-8 3-7 6h19q-11-1-5-4l8-6Z" fill="#d58c82"/>
</g>`

export function twilight(level: number): string {
  const [dusk, edge, pool] = [
    ["#62549d", "#ff9c95", "#234763"],
    ["#654a94", "#ffba89", "#155068"],
    ["#456ca0", "#ffa6c6", "#2b456c"],
    ["#794a91", "#ed91a7", "#303f70"],
  ][Math.floor((level - 1) / 3) % 4]
  return `<defs>
    <linearGradient id="gp-sky" x2="0" y2="1">
      <stop stop-color="#14183b"/><stop offset=".32" stop-color="#2b2b60"/>
      <stop offset=".62" stop-color="${dusk}"/><stop offset=".9" stop-color="${edge}"/>
    </linearGradient>
    <linearGradient id="gp-pond" x2=".18" y2="1">
      <stop stop-color="#644d86"/><stop offset=".13" stop-color="${pool}"/>
      <stop offset=".42" stop-color="#193858"/><stop offset="1" stop-color="#171c40"/>
    </linearGradient>
    <radialGradient id="gp-light">
      <stop stop-color="#fff9a3" stop-opacity=".97"/><stop offset=".23" stop-color="#ffd37f" stop-opacity=".57"/>
      <stop offset="1" stop-color="#ffa542" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gp-mist">
      <stop stop-color="#fba195" stop-opacity=".86"/><stop offset="1" stop-color="#ff929b" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gp-lilac">
      <stop stop-color="#f9d7ff"/><stop offset=".31" stop-color="#dca2ff" stop-opacity=".62"/>
      <stop offset="1" stop-color="#b48bff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <path fill="url(#gp-sky)" d="M0 0h400v133H0z"/>
  <ellipse fill="url(#gp-mist)" cx="186" cy="124" rx="148" ry="68"/>
  <g fill="#fff0bc">
    ${repeat(63, i => `<circle opacity="${.3 + i % 6 * .11}" cx="${(37 * i + 7) % 400}" cy="${(73 * i + 7) % 104}" r="${.48 + i % 5 * .13}"/>`)}
    ${[[25,78],[105,64],[142,87],[202,31],[264,66],[356,49],[173,14],[66,74]].map(([x,y], i) =>
      `<g transform="translate(${x} ${y}) scale(${i % 2 ? .5 : .72})"><g class="gp-star">${sparkle}</g></g>`).join("")}
  </g>
  <g transform="translate(224 71)">
    <circle r="48" fill="url(#gp-light)" opacity=".58"/>
    <path d="M3-18A19 19 0 1 0 17 8C-1 13-10-6 3-18" fill="#fff7ba"/>
    <g transform="translate(12 -7) scale(.8)" fill="#fff9be">${sparkle}</g>
  </g>
  <g fill="#ffb7b0" opacity=".55">
    <path d="M0 90Q11 81 26 86q13-14 30-5 8-1 12 5 30 1 40 5ZM136 103q9-9 26-6 11-9 29-1 5-1 18 4ZM256 84q36-10 63-1Z"/>
    <path d="M195 88l49 1-15 4Zm-104-7 37-1-19 3Z"/>
  </g>
  <path d="M0 95Q60 88 114 106Q145 94 174 102Q212 109 234 98T303 89L400 92V128H0Z" fill="#68528a"/>
  <path d="M0 105Q35 98 70 101T144 111Q244 124 284 99T400 95V130H0Z" fill="#443f78"/>
  <path d="M0 93Q79 99 92 105T173 119Q208 112 237 115T337 109L400 98V135H0Z" fill="#26345d"/>
  ${repeat(20, i => `<path transform="translate(${(i * 19) % 202} ${116 - Math.max(0, 150 - 10 * i) * .09}) scale(${1.4 - i % 7 * .15})"
    fill="#26345d" d="M-4 3Q-10-4 0-15 8-4 5 3Z"/>`)}
  ${cottage}
  <path fill="url(#gp-pond)" d="M0 121q174-3 212-1t188 1v439H0Z"/>
  <path fill="url(#gp-mist)" opacity=".55" d="M126 120H286V177H126Z"/>
  <g stroke-linecap="round" fill="none">
    ${repeat(26, i => `<path stroke="#ffd6bd" stroke-width="${i % 3 * .55 + .6}" opacity="${.68 - i / 40}"
      d="M${158 + (i * 31) % 65} ${121 + i * 1.82}h${i * 11 % 36 + 3}"/>`)}
    ${repeat(86, i => `<path stroke="${i % 2 ? "#86bdd7" : "#85d5da"}" stroke-width="${i % 3 * .63 + .86}" opacity="${i % 4 * .035 + .048}"
      d="M${(i * 79) % 387} ${121 + i * 73 % 387}q10 1 ${i * 7 % 22 + 13} 0"/>`)}
  </g>
  ${bank(false)}${bank(true)}
  ${repeat(27, i => `<g transform="translate(${(i * i * 13 + 53 * level + i * 47) % 397} ${113 + (i * 73) % 402})">
    <g class="gp-mote" style="animation-delay:-${i % 7 * .71}s">
      <circle r="${i % 3 * 3 + 5}" fill="url(#gp-light)" opacity=".47"/><circle r="${i % 3 * .32 + .69}" fill="#fff6a2"/>
    </g></g>`)}
  `
}

function wing(lavender: boolean): string {
  return `<g class="gp-wing" stroke="#27204b" stroke-width="1.7" stroke-linejoin="round">
    <path fill="#70bade" d="M10 1C32-9 35 10 23 13Q15 14 10 1Z"/>
    <path fill="${lavender ? "#ffcbf5" : "#aeedfa"}"
      d="${lavender ? "M11 3Q19-19 31-20C31-14 37-10 29-4Q33-1 26 2L13 6Z" : "M11 5C15-18 32-21 32-9Q32 1 11 5Z"}"/>
    <path d="M17 0L27-9M23-9l3-3" stroke="#fffdff" stroke-width="1.9" stroke-linecap="round"/>
  </g>`
}

export function firefly(lavender: boolean): string {
  const dark = lavender ? "#46316d" : "#633343"
  const shell = lavender ? "#9474e8" : "#e88336"
  const light = lavender ? "#dbbaff" : "#ffc642"
  const face = lavender ? "#f0dcff" : "#fff19b"
  const glow = lavender ? "#deb6ff" : "#fff87b"
  const halo = lavender ? "url(#gp-lilac)" : "url(#gp-light)"
  const head = lavender
    ? "M-16-8C-17-28 7-31 15-18Q24-3 10 2 0 6-10 2Q-17 0-16-8Z"
    : "M-18-8Q-18-25 0-25 17-25 18-8C20 10-19 10-18-8Z"
  return `<g stroke-linecap="round" stroke-linejoin="round">
    <circle class="gp-aura" cy="10" r="47" fill="${halo}"/>
    ${wing(lavender)}<g transform="scale(-1 1)">${wing(lavender)}</g>
    <g stroke="#201739" fill="none" stroke-width="2.5">
      <path d="M-7-21q-1-9-8-10M6-22Q8-32 13-32"/>
      <path d="M-7 13Q-10 22-15 19m22-6q4 9 9 6"/>
    </g>
    <g stroke="#231a3f" stroke-width="1.8" fill="${glow}">
      <circle cx="-15" cy="-31" r="2.7"/><circle cx="13.6" cy="-32.4" r="2.7"/>
    </g>
    <path d="${lavender ? "M0-7Q26 11 0 25-25 12 0-7Z" : "M-12 10C-12-10 13-10 13 10 14 27-12 28-12 10Z"}"
      fill="${light}" stroke="#281938" stroke-width="2"/>
    <path d="M-12 9Q-10-5 0-4 13-4 12 9Q0 14-12 9" fill="${dark}"/>
    <path d="M-11 4Q-20 6-14 11Q-10 12-8 7M11 4Q20 6 14 11Q10 12 8 7" fill="${shell}" stroke="#281938" stroke-width="2"/>
    <path d="${head}" stroke="#241839" stroke-width="2.3" fill="${shell}"/>
    <path d="M-15-7C-15-19-6-22-1-17 7-23 16-16 16-7Q16 3 0 3T-15-7" fill="${face}"/>
    <path fill="none" stroke="${light}" stroke-width="2.2" d="M-12-17q5-6 10-5"/>
    <g fill="#f38e92"><ellipse rx="3.1" ry="1.9" cx="-11" cy="-4"/><ellipse rx="3.1" ry="1.9" cx="12" cy="-4"/></g>
    <g class="gp-eyes" fill="#211634">
      <ellipse rx="2.7" ry="3.65" cx="-6.4" cy="-8.5"/><ellipse rx="2.7" ry="3.65" cx="8.2" cy="-8.5"/>
      <g fill="white"><circle cx="-5.7" cy="-10" r="1.06"/><circle cx="9" cy="-10" r="1.06"/></g>
    </g>
    <path d="M-1.5-5q2.4 3.5 5 0" fill="none" stroke="#4d233d" stroke-width="1.6"/>
    ${lavender ? '<path d="m-13-26 2.5 4.8 5.7 1.1-4 4 1 5.6-5.2-2.8-4.9 2.8 1-5.6-4.1-4 5.5-1.1Z" stroke="#5d3566" stroke-width="1.4" fill="#fff098"/>' : ""}
    <g class="gp-glow" fill="${glow}">
      <ellipse cy="16" rx="21" ry="20" fill="${halo}"/>
      <ellipse cy="15" rx="9" ry="6.8"/>
    </g>
    <path d="M-5 15q0-3 5-3" fill="none" stroke="#ffffed" stroke-width="2.6"/>
    <g transform="translate(15 22) scale(.68)" fill="#fffde9">${sparkle}</g>
  </g>`
}

const leaf = `<ellipse cy="10" rx="24" ry="15" fill="#091337" opacity=".66"/>
  <path fill="#257069" stroke="#111e3c" stroke-width="2" stroke-linejoin="round"
    d="M-21 0C-10-14 20-11 22 3l1 5C22 21-2 28-18 18L-6 9l-16 3Z"/>
  <path fill="#54b496" stroke="#183754" stroke-width="1.6" stroke-linejoin="round"
    d="M-22 7C-26-12 16-17 22 1 29 15-3 26-18 14L-3 6Z"/>
  <path fill="#97d99d" d="M-19 5Q-17-8 3-7 18-5 20 3 3-10-19 5"/>
  <path d="M-1 6L6 13M1 5L15 4M-1 3L-2-3" stroke="#308e84" stroke-width="1.5" stroke-linecap="round"/>
  <ellipse cx="10" cy="9" rx="3.4" ry="2.4" fill="#357f83"/>
  <ellipse cx="10" cy="8" rx="3.2" ry="2.2" fill="#bff8d3"/>
  <circle cx="9" cy="7.6" r="1.3" fill="white"/>`

export function bud(tile: string): string {
  const [color, light] = tile === "s" ? ["#ec8943", "#ffe56a"] :
    tile === "m" ? ["#8850ce", "#c79dff"] : ["#ee6181", "#ffb0b1"]
  const symbol = tile === "s" ?
    '<circle r="4.1" fill="#fffbd1"/><path d="M0-8v1.5M0 8v-1.5M-8 0h1.5M8 0H6.5M-5.6 5.6l1-1M5.6-5.6l-1 1M5.6 5.6l-1-1M-5.6-5.6l1 1" stroke="#fffbd1" stroke-width="1.9" stroke-linecap="round"/>' :
    '<path d="M1-7A7 7 0 1 0 7 3Q-3 5 1-7" fill="#fffbe4"/>'
  return `<path d="M0 10Q-20 0-11-16l4 3q2-8 8-11 6 4 7 11l5-4Q19 3 0 10Z" stroke="#342047" fill="${light}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-12-14Q7-5 3 7L0 9Q-14 3-12-14Z" fill="${color}"/>
    <path d="M0 8Q-6 0 12-14 15 2 0 8Z" fill="${color}"/>
    <path d="M-14-1Q-4 0 0 7 6-1 15-3 9 12 0 11-10 9-14-1Z" fill="#9edc86" stroke="#204655" stroke-width="1.5"/>
    ${tile === "*" ? '<path d="M-4-13q1-5 4-6M-9-10l2 4" fill="none" stroke="#ffe1ca" stroke-linecap="round" stroke-width="2.4"/>' :
      `<g transform="translate(0 -8)"><circle r="10.2" fill="${tile === "s" ? "#944826" : "#432976"}"/>${symbol}</g>`}
    <g fill="#fff7bf" transform="translate(18 -17) scale(.64)">${sparkle}</g>`
}

export function flower(tile: string): string {
  const [light, dark] = tile === "s" ? ["#fff38d", "#f6a63f"] :
    tile === "m" ? ["#efd8ff", "#a581fc"] : ["#ffd1b6", "#ff7298"]
  return daisy(0, 0, 1, light, dark)
}

export function pad(tile: string, closed: boolean, occupied: boolean): string {
  if (closed && tile === ".") {
    return '<path fill="none" d="M-15 6q11 6 27 1m-23-6q12-4 22 0" stroke="#77c1cc" opacity=".46" stroke-width="1.75" stroke-linecap="round"/>'
  }
  if (tile === ".") return leaf
  if (!closed && !occupied) return leaf + bud(tile)
  const bloom = `<circle fill="url(#gp-light)" r="34"/>${flower(tile)}`
  if (closed) return bloom
  return `${leaf}<g class="gp-bloom">${bloom}</g>
    <g class="gp-burst" fill="#fff8c7" opacity="0">
      ${repeat(6, i => `<g transform="rotate(${60 * i}) translate(0 -32)">${sparkle}</g>`)}
    </g>`
}

export interface Spot { x: number; y: number }

export function layout(pond: string) {
  const pads = [...pond].map((_, i) => i).filter(i => pond[i] !== "-")
  const lastX = Math.max(...pads.map(i => i % 5))
  const lastY = Math.max(...pads.map(i => Math.floor(i / 5)))
  const width = Math.min(115, 304 / lastX)
  const height = Math.min(110, 306 / lastY)
  const spots = new Map<number, Spot>()
  for (const i of pads) {
    spots.set(i, { x: 200 + (i % 5 - lastX / 2) * width, y: 325 + (Math.floor(i / 5) - lastY / 2) * height })
  }
  return { spots, size: Math.min(95, width * .88, height * .86) }
}

export function trails(spots: Map<number, Spot>, closed: number, from: number, moves: number[]): string {
  const paths: string[] = []
  for (const [i, a] of spots) {
    if (closed & (1 << i)) continue
    for (const j of [i + 1, i + 5]) {
      const b = spots.get(j)
      if (!b || closed & (1 << j) || a.x !== b.x && a.y !== b.y) continue
      const lit = i === from && moves.includes(j) || j === from && moves.includes(i)
      const dip = i % 2 ? 9 : -10
      const x = (a.x + b.x) / 2 + (a.x === b.x ? dip : 0)
      const y = (a.y + b.y) / 2 + (a.y === b.y ? dip : 0)
      paths.push(`<path d="M${a.x} ${a.y}Q${x} ${y} ${b.x} ${b.y}" fill="none" stroke-linecap="round"
        stroke="${lit ? "currentColor" : "#90c7cf"}" opacity="${lit ? 1 : .74}" stroke-width="${lit ? 4 : 3.1}" stroke-dasharray="1 8"/>`)
    }
  }
  return paths.join("")
}

export const ring = `<circle r="30" fill="currentColor" fill-opacity=".11" stroke="#091634" stroke-width="5"/>
  <circle r="30" fill="none" stroke="currentColor" stroke-width="2.9"/>`

export const pointer = '<path d="M-10-43H10L0-32Z" stroke="#262040" stroke-linejoin="round" stroke-width="3" fill="#fff"/>'
