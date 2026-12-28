import type { GameScreen, ScreenContext } from "../game.ts"
import { button, element, picture, question, stack } from "../ui.ts"
import type { QuizView } from "./quiz.ts"

function timerLabel(seconds: number): string {
  if (seconds === 0) return "Time to meet up!"
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}

export function quizScreen(root: HTMLElement, context: ScreenContext): GameScreen<QuizView> {
  const { names } = context
  const box = stack()
  box.className = "night quiz"
  root.replaceChildren(box)
  let current: QuizView
  let pick = -1
  let prediction = -1
  let double = false
  let predicting = false

  function draw(): void {
    const view = current
    const { player, phase, kind, turn, count, lead, card, mission, classic, token } = view
    const person = names[player]
    const partner = names[player === 0 ? 1 : 0]
    const art = player ? "Cat" : "Dog"
    const progress = element("div", "quiz-progress")
    progress.append(element("span", "", "Card " + turn + " of " + count))
    for (let i = 0; i < count; i++) progress.append(element("i", i < turn ? "inked" : ""))
    const send = (type: string) => context.send({ type, token })
    const next = (label: string) => button(label, () => send("next"))
    const skip = button(mission ? "Skip mission" : "Skip card", () => send("skip"), "minor")
    const content = stack()
    const scores = element("div", "quiz-scores")
    names.forEach((name, i) => scores.append(element("span", "", name + "   " + view.scores[i])))
    switch (phase) {
      case "handoff": {
        const detail = view.replayPrivateTurn ?
          "Your scores stay the same. Take turns making fresh picks for this card in private." :
          "Keep the screen to yourself until you lock in."
        content.append(picture(art + "Phone"), question("Pass to " + person, detail),
          button("I’m ready", () => send("ready")), skip)
        break
      }
      case "looking":
        content.append(picture("Letter"), question("Look together", "Both picks are in."),
          button("Reveal", () => send("open")), skip)
        break
      case "next":
        content.append(picture(art + "Hello"), question("Locked in", "Waiting for " + partner + ". You’ll see both picks together."), skip)
        break
      case "votes":
      case "choose": {
        const voting = kind === "approve"
        const guessing = kind === "classic" && lead !== player
        const instruction = voting ? "Vote in private" : kind === "vote" ? "Who’s more likely?" :
          predicting ? "2 of 2 · Pick " + partner + "’s answer" : guessing ? "Predict " + partner + "’s answer" :
          kind === "predict" ? "1 of 2 · Pick your own answer" : "Pick your own answer"
        const label = element("div", "quiz-person")
        label.append(picture(art, "face"), stack(element("strong", "", person), element("span", "", instruction)))
        const title = element("h1", "quiz-question", voting ? mission!.vote : card!.question)
        const options = voting ? ["A hit!", "Not for me"] : card!.options ?? names
        const choices = element("div", "quiz-options")
        const choicesButtons = options.map((name, i) => {
          const choice = button(name, () => {
            if (predicting) prediction = i
            else pick = i
            context.haptic("tap")
            sync()
          }, "quiz-option")
          choices.append(choice)
          return choice
        })
        const canPredict = kind === "predict" && !predicting
        const lock = button(canPredict ? "Next, guess " + partner : "Lock in", () => {
          if (canPredict) { predicting = true; draw(); return }
          context.send({
            type: "lock", token, pick,
            ...(kind === "predict" ? { prediction } : {}),
            ...(view.canDouble && double ? { double } : {}),
          })
        })
        function sync() {
          const active = predicting ? prediction : pick
          choicesButtons.forEach((choice, i) => choice.setAttribute("aria-pressed", String(i === active)))
          lock.disabled = active < 0
        }
        sync()
        content.append(progress, label, title)
        if (voting) content.append(element("p", "detail", mission!.reunion))
        if (predicting) content.append(button("Your answer is “" + options[pick] + "” · Change", () => {
          predicting = false
          draw()
        }, "minor quiz-saved-pick"))
        content.append(choices)
        if (view.canDouble) {
          const wager = button("Double this guess · 2 or 0", () => {
            double = !double
            wager.setAttribute("aria-pressed", String(double))
          }, "quiz-double")
          wager.setAttribute("aria-pressed", String(double))
          content.append(wager)
        }
        content.append(stack(lock, skip))
        break
      }
      case "reveal":
      case "badge": {
        const { choices, earned } = view.revealed!
        const voting = phase === "badge"
        const win = voting ? !!view.badge : earned[0] + earned[1] > 0
        const options = voting ? ["A hit!", "Not for me"] : card!.options ?? names
        const title = voting ? view.badge ?? "Picks revealed" :
          kind === "vote" ? win ? "Unanimous!" : "A split decision" :
          earned[0] && earned[1] ? "You both called it!" : win ? names[earned[0] ? 0 : 1] + " called it!" : "A plot twist!"
        content.append(picture(win ? "HighFive" : "Oops", "quiz-reaction"), element("h1", "heading", title))
        const results = element("div", "quiz-pair")
        choices.forEach((result, i) => {
          const label = classic && !voting && i !== lead ? " guessed" : " picked"
          const panel = stack(element("small", "", names[i] + label), element("strong", "", options[result.pick]))
          if (result.prediction !== undefined) panel.append(element("span", "", "Guessed “" + options[result.prediction] + "”"))
          if (!voting && (!classic || lead !== i)) {
            panel.append(element("b", "", "+" + earned[i] + (result.double ? " on a double" : "")))
          }
          results.append(panel)
        })
        content.append(results)
        if (card?.after) content.append(element("p", "prompt-after", card.after))
        content.append(scores, next(turn === count ? "See scores" : "Continue"))
        break
      }
      case "mission":
      case "hunt": {
        content.append(picture(phase === "mission" ? view.missionArt! : "Letter", "quiz-reaction"),
          question(mission!.title, mission!.steps.join(" ")), element("p", "detail", mission!.noSpend))
        if (phase === "mission") {
          content.append(element("p", "prompt-after", "Two hits earn a shared badge. Your scores stay the same."), next("Start mission"))
        } else {
          const time = view.remaining
          if (time === undefined) content.append(button("Start 5-minute timer", () => send("timer"), "outline"))
          else content.append(element("strong", "quiz-timer", timerLabel(time)))
          if (context.seat !== "shared" && view.back?.[player]) {
            content.append(element("p", "prompt-after", "Waiting for " + partner + " to come back."))
          } else content.append(next(context.seat === "shared" ? "We’re ready to vote" : "I’m ready to vote"))
        }
        content.append(skip)
        break
      }
      case "finish": {
        const winner = view.scores[0] === view.scores[1] ? "You both win!" :
          names[view.scores[0] > view.scores[1] ? 0 : 1] + " wins!"
        content.append(picture("Trophy"), element("h1", "heading", winner), scores)
        if (view.badge) content.append(element("strong", "", view.badge))
        content.append(button("Rematch", () => send("again")), button("Leave game", context.leave, "minor"))
        break
      }
    }
    box.replaceChildren(content)
    root.scrollTop = 0
  }

  return {
    update(view) {
      if (current?.token === view.token && current.phase === view.phase && current.player === view.player) {
        if (view.phase !== "hunt" || current.remaining === view.remaining && current.back?.[view.player] === view.back?.[view.player]) return
        const timer = box.querySelector(".quiz-timer")
        if (timer && view.remaining !== undefined && current.back?.[view.player] === view.back?.[view.player]) {
          timer.textContent = timerLabel(view.remaining)
          current = view
          return
        }
      }
      current = view
      pick = prediction = -1
      double = predicting = false
      draw()
      if (view.revealed) context.haptic(view.revealed.earned.some(Boolean) ? "success" : "tap")
    },
    destroy() { box.remove() },
  }
}
