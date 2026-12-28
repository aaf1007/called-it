import {animal, art, E, faceSVG, outfits, svg} from "../art.ts"
import {safe, type Seat} from "../core.ts"
import {prices} from "../life/daily.ts"
import type {Screen} from "../life/home.ts"
import {button, icon, pressed, primary, type Mount} from "../ui/design.ts"
import {moments} from "./mix.ts"
import {show, top} from "./shared.ts"

const savedChest = (s: Screen) => s.plan.previous?.some(item => item.kind === "chest" && !item.reward)

function fitting(s: Screen, who: Seat, hat: number): string {
  const [name,, color] = outfits[hat]
  const wearing = s.looks[who] === hat
  const owned = s.plan.wardrobe.includes(hat)
  const need = prices[hat] - s.hearts
  const daisy = savedChest(s) ? "Ready in a saved chest." :
    s.plan.done.length === moments.length ? "Ready in your daily chest." : "Finish all 3 moments together."
  const help = wearing ? "Currently wearing" : owned ? "Ready to wear" : hat === 1 ? daisy :
    need > 0 ? "Collect hearts by playing together." : "Yours to share."
  const portrait = svg(E(0, 4, 47, "#4137571c", 8) + animal(s.characters[who], "wink", hat), "-80 -133 160 154")
  return '<div class="closet-preview" style="background:' + color + '">' + portrait +
    '<div aria-live="polite"><small>' + (wearing ? "For " : "Preview for ") + safe(s.names[who]) + '</small><h2>' + safe(name) +
    '</h2><p>' + help + '</p></div></div>'
}

function collection(s: Screen, who: Seat, preview: number): string {
  return outfits.map(([name,, color], hat) => {
    const status = s.looks[who] === hat ? "Wearing" : s.plan.wardrobe.includes(hat) ? "Owned" :
      hat === 1 ? icon("lock") + " Chest" : art("heart") + prices[hat]
    const price = prices[hat] + " hearts"
    const label = !s.plan.wardrobe.includes(hat) ? (hat === 1 ? "Daily chest" : price) : status
    return button("hat/" + hat, '<span style="background:' + color + '">' +
      faceSVG(s.characters[who], "open", hat) + '</span><b>' + safe(name) + '</b><small>' + status + '</small>',
      "closet-item", name + ", " + label, pressed(preview === hat))
  }).join("")
}

function action(s: Screen, who: Seat, hat: number): string {
  if (s.looks[who] === hat) return button("wear", icon("yes") + "Wearing", "sn-primary", "", "disabled")
  if (s.plan.wardrobe.includes(hat)) return primary("wear", "Wear " + outfits[hat][0])
  if (hat === 1) return savedChest(s) ? primary("saved-chest", "View saved chest") : primary("chest", "View daily chest")
  const need = prices[hat] - s.hearts
  if (need > 0) return primary("wear", "Earn " + need + " more " + (need === 1 ? "heart" : "hearts"), true)
  return primary("wear", "Get for " + prices[hat] + " hearts")
}

export const closet: Mount = (root, ui, detail) => show(root, ui, initial => {
  let who = initial.seat
  let preview: number | null = detail === "daisy" ? 1 : null
  return {
    render(s) {
      const hat = preview ?? s.looks[who]
      const tabs = s.names.map((name, i) => button("dress/" + i, safe(name), "", "", pressed(who === i))).join("")
      return '<div class="today-closet">' + top(s, "Closet") +
        '<div class="closet-switch" role="group" aria-label="Choose who to dress">' + tabs + '</div>' +
        fitting(s, who, hat) + '<div class="closet-items">' + collection(s, who, hat) + '</div>' +
        action(s, who, hat) + '</div>'
    },
    async activate(id, s) {
      if (id === "saved-chest") return ui.open("daily","saved-chest")
      if (id === "dress/0" || id === "dress/1") {
        who = id === "dress/0" ? 0 : 1
        preview = null
        return
      }
      if (id.startsWith("hat/")) {
        const hat = Number(id.slice(4))
        if (outfits[hat]) preview = hat === s.looks[who] ? null : hat
        return
      }
      if (id !== "wear" || preview === null || preview === s.looks[who]) return
      const hat = preview
      const owned = s.plan.wardrobe.includes(hat)
      if (!owned && (hat === 1 || prices[hat] > s.hearts)) return
      const wear = {type:"wear", who, hat}
      if (await ui.session.send("daily", owned ? wear : {...wear, cost:prices[hat]})) {
        preview = null
        ui.device.haptic("win")
        ui.toast(owned ? "Outfit updated!" : outfits[hat][0] + " is yours to share!")
      }
    },
  }
})
