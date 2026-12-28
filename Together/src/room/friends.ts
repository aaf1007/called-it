import type { Player } from "../game.ts"
import { at, box, coral, cream, fill, flower, gold, group, heart, ink, line, oval, repeat, shape, star } from "./draw.ts"
import { stage, type Mood, type Outfit, type Pet, type Task } from "./state.ts"

const ginger = "#ffb353"
const stripe = "#ed8238"
const toffee = "#f9debd"
const charcoal = "#443337"
const fur = [cream, ginger] as const

function dog(): string {
  return shape("M-40 -9Q-35 -29 -13 -30L-16 -35Q-14 -37 -6 -33Q-9 -42 3 -35Q8 -39 11 -32C31 -31 44 -17 44 0Q49 5 45 10L48 12Q47 16 42 17C33 37 -30 40 -42 18L-46 17L-45 12Q-49 9 -44 4Z", cream, ink, 3.4) +
    fill("M-41 10Q-32 26 -15 27Q13 34 40 17Q35 28 13 31Q-34 36 -41 10", toffee) +
    line("M-3 -27L3 -29L1 -25L8 -27", "#f0d6ba", 2.4) +
    group("op-ear", shape("M-23 -26C-23 -13 -37 -7 -38 12C-40 23 -54 14 -53 1Q-57 -7 -49 -16C-42 -25 -31 -32 -23 -26Z", charcoal, ink, 3.4) +
      line("M-45 -8Q-48 -4 -48 2", "#806366", 3)) +
    group("op-ear-right", shape("M26 -26C24 -15 34 6 42 10Q55 16 53 -3Q54 -16 39 -25Q29 -31 26 -26Z", charcoal, ink, 3.4) +
      line("M44 -13Q47 -10 48 -5", "#806366", 2.8))
}

function cat(): string {
  return shape("M-41 -8Q-43 -25 -36 -43Q-33 -49 -16 -30Q0 -34 16 -30C24 -38 36 -45 39 -40Q44 -31 41 -8L45 -1L43 2L47 6L44 8Q47 12 42 15Q40 29 15 33Q-28 39 -41 20L-45 18L-43 15L-47 12L-44 9Q-47 5 -41 -8Z", ginger, ink, 3.4) +
    fill("M-36 -20L-33 -36Q-30 -37 -23 -26Z M24 -26Q30 -33 35 -33L36 -20Z", "#ff8370") +
    fill("M-14 -29Q-12 -18 -9 -21L-7 -30ZM-4 -30Q0 -10 3 -22L5 -30ZM10 -29Q11 -16 16 -29ZM-42 -2Q-24 -2 -34 3L-43 4ZM-43 7Q-25 9 -34 12L-41 12ZM42 -3Q23 1 34 3L43 2ZM43 6Q25 12 38 11L42 10Z", stripe) +
    fill("M-36 23Q-30 16 -19 15C-10 13 -11 3 -1 3C10 2 9 12 23 15Q31 16 36 22Q25 32 0 32Q-26 32 -36 23", cream) +
    line("M-37 9L-50 6M-37 15L-49 17M37 9L50 5M38 14L49 15", ink, 2.1)
}

function expression(player: Player, mood: Mood, hugging: boolean): string {
  const sleepy = mood === "nap" || hugging
  const pout = mood === "sulk"
  const smile = mood === "dance" || mood === "silly"
  let eyes: string
  if (sleepy) eyes = line("M-20 0Q-15 6 -10 0M9 0Q14 6 19 0", ink, 3.1)
  else if (mood === "love") eyes = heart(-14, 1, 0.72, "#f44054", "#a63943") + heart(14, 1, 0.72, "#f44054", "#a63943")
  else if (smile) eyes = line(mood === "silly" ? "M-19 -3L-11 1L-19 4M18 -4L10 1L18 4" : "M-20 2Q-15 -7 -10 2M9 2Q14 -7 19 2", ink, 3.3)
  else eyes = group("op-blink", repeat(2, i => {
    const x = i ? 14 : -14
    return oval(x, 0, 3.3, 4.4, ink) + oval(x - 0.7, -1.5, 0.85, 1, cream)
  })) + (pout ? line("M-20 -7L-11 -4M10 -4L19 -7", ink, 2.8) : "")
  const mouth = pout ? line("M-6 15Q-1 10 6 15", ink, 2.6)
    : mood === "nap" ? oval(0, 13, 3, 3.8, ink)
    : smile ? shape("M-7 10Q0 12 7 10Q6 20 0 20Q-6 20 -7 10Z", "#ff9486", ink, 2.4)
    : line("M0 8V11Q-4 16 -9 11M0 11Q4 16 9 11", ink, 2.8)
  return oval(-23, 8, 6.9, 4.1, "#ff9388") + oval(23, 8, 6.9, 4.1, "#ff9388") +
    eyes + fill(player === 0 ? "M-6 5C-6 0 6 0 6 5Q0 15 -6 5Z" : "M-4 5Q0 2 4 5Q0 13 -4 5", ink) + mouth
}

export function hatArt(hat: number): string {
  switch (hat) {
    case 1:
      return at(0, 0, line("M-2 -9Q-4 -15 2 -15", ink, 4) +
        shape("M-19 6C-31 -9 6 -20 19 -5Q28 5 15 7Q-7 12 -19 6Z", "#ef5a4d", ink, 2.8) +
        line("M-15 4Q1 0 17 4", "#ac3945", 2.1) + oval(-10, -4, 4, 1.9, "#ff9981"), "rotate(-12)")
    case 2:
      return shape("M0 -2Q-20 -19 -20 -6Q-24 17 -1 5Q21 16 20 2Q19 -17 0 -2Z", "#ff8c9f", ink, 2.8) +
        line("M-10 -1L-2 2L-10 4M9 -2L2 2L11 4", "#ac4557", 1.9) + oval(0, 1, 5, 6, coral, ink, 2)
    case 3:
      return oval(-1, -15, 7, 6, cream, ink, 2.5) +
        shape("M-20 5Q-21 -13 -1 -13Q18 -13 20 5Z", "#6dbfac", ink, 2.5) +
        box(-22, 0, 44, 11, 5, "#8cd8b9", ink, 2.5) +
        line("M-14 4v3M-8 4v3M-2 4v3M4 4v3M10 4v3M16 4v3", "#428575", 1.7)
    case 4:
      return shape("M0 7Q-20 13 -21 -5Q-5 -6 0 7Q5 -9 21 -8Q21 8 0 7", "#68bd7a", ink, 2.3) +
        flower(0, 0, 1.25, ink) + flower(0, 0, 1, "#ffe3e4", "#ff984c")
    case 5:
      return shape("M-15 10L-20 -9L-8 -3L0 -14L9 -3L19 -9L15 10Q0 7 -15 10Z", gold, ink, 2.7) +
        heart(0, 1, 0.42) + star(18, -11, 0.6, "#fff1bc")
    default:
      return ""
  }
}

export function portrait(id: Player, mood: Mood, hat = 0, hugging = false): string {
  return (id === 0 ? dog() : cat()) + expression(id, mood, hugging) +
    at(hat === 4 ? 19 : 0, id === 0 ? -33 : -31, hatArt(hat), hat === 4 ? "rotate(17)" : "")
}

const colors = ["#77b4d7", "#f86356", "#fffaee", "#ffc946", "#66b998", "#aa8ed9"]
const hems = ["#3b6c99", "#c93943", "#335b92", "#e8942e", "#328674", "#765a9d"]

export function shirt(top: number): string {
  const base = shape("M-19 -20Q-28 -9 -27 13Q-30 21 0 21Q30 20 27 13Q28 -6 18 -20Z", colors[top], ink, 2.9)
  let detail = ""
  switch (top) {
    case 0:
      detail = fill("M-12 -17H11L9 -2H-10Z", "#fff3d4") +
        line("M-10 -13H9M-9 -8H9", coral, 2.5) +
        box(-11, 0, 22, 13, 4, "#528fb8", "#335c7a", 1.4) +
        oval(-15, -4, 2.9, 2.8, gold, ink, 1.2) + oval(15, -4, 2.9, 2.8, gold, ink, 1.2) + flower(0, 6, 0.46)
      break
    case 1:
      detail = line("M-23 -7L-11 -5M10 -5L23 -7M-24 3L-15 4M14 4L25 2", "#ffb194", 3) +
        heart(0, 3, 0.94, cream, "#dd4245")
      break
    case 2:
      detail = line("M-21 -6Q0 25 21 -6M-24 11Q0 16 24 11", "#395788", 4.3) +
        shape("M-5 0L4 0L8 12L-2 8L-10 13Z", coral, ink, 1.8)
      break
    case 3:
      detail = flower(0, 3, 0.97, cream, "#f28937") + flower(-17, -5, 0.42) + flower(18, -3, 0.42)
      break
    case 4:
      detail = shape("M-23 -10L-7 4L0 1L8 4L23 -10Z", "#ffcf56", ink, 2.1) +
        line("M-7 9H8", "#2b7167", 2.5) + oval(0, 2, 4, 4, "#ff794b", ink, 1.8)
      break
    case 5:
      detail = line("M-9 4Q0 -1 3 -9L9 3", "#4b7254", 2.1) +
        oval(-8, 6, 5.5, 5.4, "#ff5c62", ink, 1.8) + oval(8, 5, 5.6, 5.7, "#ff7685", ink, 1.8) +
        fill("M2 -8Q9 -14 15 -7Q6 -4 2 -8", "#8ce59f")
  }
  return base + line("M-23 14Q0 21 23 14", hems[top], 2.4) + detail
}

function paw(id: Player, top: number): string {
  return shape("M-7 -6Q0 -11 8 -5L9 6Q6 11 -8 7Z", colors[top], ink, 2.6) +
    shape("M-8 5Q1 8 9 5Q13 18 3 21Q-10 22 -8 5Z", fur[id], ink, 2.6) +
    line("M-2 16L-1 19", id ? stripe : "#d8ae96", 1.4)
}

function moodMarks(mood: Mood): string {
  switch (mood) {
    case "sulk":
      return at(35, -111, group("op-huff",
        shape("M0 5Q-20 -2 -12 -10Q-12 -23 2 -18Q13 -24 15 -13Q26 -9 18 -1Q15 4 0 5", "#94889f", ink, 2.5) +
        line("M-8 -9Q11 -16 1 -6Q-6 0 -3 -8Q2 -15 12 -6", "#514158", 2.3) +
        line("M-7 8L-9 12M8 8L6 12", "#5389b9", 2.3)))
    case "love":
      return group("op-float", heart(34, -114, 0.9) + heart(48, -128, 0.6, "#ff96a2") + heart(-37, -120, 0.55))
    case "nap":
      return group("op-float", line("M26 -109H35L26 -101H35M39 -124H52L39 -111H52", "#55436c", 3.5))
    case "dance":
      return group("op-huff", line("M31 -111V-129L49 -133V-116", ink, 3.2) + oval(26, -110, 6, 4, ink) +
        oval(44, -115, 6, 4, ink) + star(-39, -109, 1.1) + star(-51, -80, 0.69))
    case "silly":
      return group("op-huff", star(-42, -109, 1.2) + star(48, -96, 1.3) + star(37, -120, 0.6, cream))
    default:
      return ""
  }
}

export function friend(id: Player, outfit: Outfit, mood: Mood, hugging: boolean): string {
  const { top, hat } = outfit
  const tail = id ? shape("M19 -13Q49 -8 47 -32Q46 -44 55 -42Q65 -39 59 -21Q52 1 18 -1Z", ginger, ink, 3) +
    line("M50 -30L58 -28M46 -19L53 -15M38 -11L41 -6", stripe, 4)
    : shape("M-19 -5Q-45 -4 -47 -23Q-49 -34 -37 -32Q-29 -33 -29 -24Q-32 -20 -19 -20Z", cream, ink, 3)
  const feet = repeat(2, i => group(i ? "op-right-foot" : "op-left-foot",
    oval(i ? 14 : -14, -6, 10.5, 8.5, fur[id], ink, 2.9)))
  const arms = repeat(2, i => {
    const raised = mood === "dance" || mood === "silly"
    const angle = mood === "sulk" ? 64 : raised ? -138 : mood === "love" ? 46 : -14
    return at(i ? 24 : -24, -40,
      at(0, 0, paw(id, top), `scale(${i ? 1 : -1} 1) rotate(${angle})`))
  })
  const lean = hugging ? (id ? -9 : 9) : mood === "nap" ? 13 : mood === "sulk" ? -5 : id ? 3 : -3
  return group(`op-friend op-friend-${id} op-${mood}`,
    group("op-tail", tail) + feet + at(0, -32, shirt(top)) +
    (hugging ? at(id ? 25 : -25, -42, paw(id, top), `rotate(${id ? -14 : 14})`) : arms) +
    at(hugging ? (id ? 10 : -10) : 0, mood === "sulk" ? -75 : -80,
      group("op-breathe", portrait(id, mood, hat, hugging)), `rotate(${lean})`) +
    (hugging ? "" : moodMarks(mood)))
}

export function embrace(players: [Outfit, Outfit]): string {
  return group("op-float", heart(0, -127, 1.35) + heart(-18, -139, 0.6, "#ff92a3") + star(19, -132, 0.8, cream)) +
    at(-10, -39, paw(0, players[0].top), "rotate(-99) scale(1 1.4)") +
    at(10, -30, paw(1, players[1].top), "rotate(73) scale(1 1.4)")
}

const buns = ["#ffdd98", "#ffb5bb", "#afdfc6"]
export function bunny(coat: number, hearts: number, pose?: Task | "back" | "kiss"): string {
  const color = buns[coat]
  const level = stage(hearts)
  const back = pose === "back"
  const ears = repeat(2, i =>
    at(i ? 10 : -10, -42, group("op-ear", shape("M-5 5C-11 -14 -8 -24 0 -24Q12 -24 6 6Z", color, ink, 2.6) +
      (back ? "" : oval(0, -11, 3.4, 9, "#f39387"))), `rotate(${i ? 26 : -22})`))
  const tuft = shape("M0 2Q-13 0 -10 -10Q-2 -9 0 -3Q3 -15 13 -11Q13 -1 0 2", "#74bf73", ink, 2.1)
  const bloom = level === 0 ? "" : flower(0, -8, level === 1 ? 0.48 : 0.92, ink) +
    flower(0, -8, level === 1 ? 0.34 : 0.75, level === 1 ? "#ffad7e" : "#ff7690")
  const face = oval(-16, -27, 4, 2.6, "#fb897c") + oval(16, -27, 4, 2.6, "#fb897c") +
    (pose === "kiss" ? oval(-10, -31, 2.2, 3, ink) + line("M6 -34L13 -31L6 -29", ink, 2.3)
      : pose === "pet" ? line("M-14 -31Q-10 -36 -6 -31M6 -31Q10 -36 14 -31", ink, 2.3)
      : group("op-blink", oval(-10, -31, 2.2, 3, ink) + oval(10, -31, 2.2, 3, ink))) +
    oval(0, -28, 2.2, 1.6, ink) + (pose === "kiss" ? line("M0 -26Q5 -26 2 -24Q5 -22 0 -22", ink, 1.8)
      : line("M-4 -25Q-2 -23 0 -26Q3 -23 5 -26M0 -26V-28", ink, 1.6))
  const tail = shape("M-6 -5Q-12 -9 -7 -13Q-6 -19 0 -17Q7 -19 7 -13Q13 -8 6 -5Q3 1 -6 -5Z", cream, ink, 2.2)
  const paws = oval(-10, -14, 4.6, 5.1, color, ink, 1.9) + oval(10, -14, 4.6, 5.1, color, ink, 1.9) +
    (level === 2 ? heart(0, -12, 0.45) : "")
  return at(0, 0,
    oval(0, -14, 17, 15, color, ink, 2.6) + (back ? "" : oval(0, -10, 10, 9, cream)) +
    oval(-11, -3, 6, 4.5, cream, ink, 2) + oval(11, -3, 6, 4.5, cream, ink, 2) +
    ears + shape("M-24 -30Q-25 -52 0 -51Q23 -53 24 -31Q28 -22 18 -18Q8 -14 0 -16Q-25 -14 -24 -30Z", color, ink, 2.6) +
    (back ? "" : face) + at(0, -48, tuft + bloom) + (back ? tail : paws),
  `scale(${0.86 + level * 0.14})`)
}

export function toy(task: Task): string {
  if (task === "pet") return heart(0, -1, 1.23) + star(12, -11, 0.58)
  if (task === "play") return oval(0, 0, 12, 12, "#f4809e", ink, 2.1) +
    line("M-8 -5Q1 -2 10 0M-9 1L8 7M-2 -10L-5 -5M4 -10L1 -3M10 6Q14 12 18 7", "#a34161", 1.9)
  return at(0, 1, shape("M-6 -6Q-8 -13 -13 -13Q-8 -20 -2 -13Q2 -22 8 -15L4 -7Z", "#60af65", ink, 2) +
    shape("M-8 -6Q0 -12 8 -6Q8 3 0 14Q-6 9 -8 -6Z", "#ff9146", ink, 2.3) +
    line("M-6 -3L-2 -2M5 1L1 2M-3 6L0 7", "#c5582f", 1.5), "rotate(32)")
}

export function basket(pet: Pet | null, coat: number, task?: Task): string {
  const back = oval(0, -7, 38, 14, "#ab5b42", ink, 2.5) + oval(0, -7, 33, 10, "#ffb5a1")
  const wicker = shape("M-37 -8C-22 7 22 7 37 -8L31 7Q27 16 0 16Q-27 16 -31 7Z", "#e29a50", ink, 2.4) +
    line("M-29 2Q0 15 29 2M-21 2L-19 10M-10 5L-9 13M0 6V14M10 5L9 13M21 2L19 10", "#b46737", 1.7) +
    heart(0, 7, 0.6, "#ff7164")
  return oval(1, pet ? 1 : 10, pet ? 23 : 41, pet ? 5 : 10, "#843c3033") + (pet ? "" : back) +
    group("op-hop", bunny(coat, pet?.hearts ?? 0, task) +
      (task === "feed" ? at(0, -18, group("op-carrot", toy("feed")), "scale(.72)") : "") +
      (task === "pet" ? at(1, -18, group("op-toy", toy("pet")), "scale(.64)") : "")) +
    (pet ? "" : wicker)
}
