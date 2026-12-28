import {other} from "../core.ts"
import {questions, quick, type Moment} from "../life/daily.ts"
import {dailyLetter} from "../life/mail.ts"
import type {Screen} from "../life/home.ts"

export const moments: Moment[] = ["question", "note", "quick"]
export const labels = {
  question: {title:"Daily question", image:"question", kind:"question", tip:"Pick and predict"},
  note: {title:"Love note", image:"mail", kind:"note", tip:"Send a little love"},
  quick: {title:"Quick game", image:"play", kind:"game", tip:"Who’s more likely?"},
}

export function mix(s: Screen, preferred: Moment = "question") {
  const {seat, plan, inbox} = s
  const partner = s.names[other(seat)]
  const incoming = dailyLetter(s)
  const opened = !!incoming?.item && !plan.done.includes("note")
  const sent = inbox.letters.some(m => m.from === seat && m.day === s.day)
  const question = questions[plan.index][0]
  const note = incoming ? "A note from " + partner : sent ? "A note for " + partner : "Leave a note"
  const options = {
    question: {
      prompt:question, label:labels.question.title, submitted:!!plan.answer,
      status:plan.answered ? partner + " answered" : "Today’s question", action:"Answer",
      finished:"See your answers",
    },
    note: {
      prompt:note, label:note, submitted:sent && !incoming,
      status:opened ? "Your turn" : incoming ? "A little surprise" : "Make " + partner + " smile",
      action:opened ? "Reply or send a heart" : incoming ? "Read note" : sent ? "Write another" : "Write a note",
      finished:"Saved in Notes",
    },
    quick: {
      prompt:quick[plan.game], label:labels.quick.tip, submitted:plan.pick !== null,
      status:plan.voted ? partner + " made a pick" : "Make your pick", action:"Play now",
      finished:"See your picks",
    },
  }
  // Preference breaks ties. Offer playable turns before waiting or finished ones.
  const first = Math.max(0, moments.indexOf(preferred))
  return moments.map((_, i) => {
    const id = moments[(first + i) % moments.length]
    const option = options[id]
    const done = plan.done.includes(id)
    const waiting = !done && option.submitted
    return {
      ...labels[id], id, done, waiting, prompt:option.prompt,
      label:done || waiting ? labels[id].title : option.label,
      status:done ? option.finished : waiting ? "Waiting for " + partner : option.status,
      action:waiting && id !== "note" ? "See my turn" : option.action,
      rank:done ? 2 : waiting ? 1 : 0,
    }
  }).sort((a, b) => a.rank - b.rank)
}
