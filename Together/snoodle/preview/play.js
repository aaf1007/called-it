const guide = document.querySelector("dialog")
document.querySelector("#help").onclick = () => guide.showModal()

const switches = document.querySelectorAll("nav button")
function select(phone) {
  document.body.dataset.phone = phone
  for (const button of switches) button.setAttribute("aria-pressed", button.getAttribute("aria-controls") === phone)
}
for (const button of switches) button.onclick = () => select(button.getAttribute("aria-controls"))

const phones = [...document.querySelectorAll("iframe")]
const banner = document.querySelector("#invite")
const notice = banner.querySelector("strong")
const send = document.querySelector("#send")
const prefix = location.origin + "/invite#"
let pending

function clear() {
  pending = undefined
  banner.hidden = true
}
document.querySelector("#dismiss").onclick = clear
window.addEventListener("message", ({origin, source, data}) => {
  if (origin !== location.origin || data?.type !== "snoodle-preview-invite") return
  const from = phones.find(phone => phone.contentWindow === source)
  const {url} = data
  if (!from || typeof url !== "string" || !url.startsWith(prefix) || !/^[\w-]{43}$/.test(url.slice(prefix.length))) return
  const target = phones.find(phone => phone !== from)
  pending = {target, url}
  notice.textContent = from.title + " invite"
  send.textContent = "Open on " + target.title
  banner.hidden = false
  send.focus()
})
send.onclick = () => {
  if (!pending) return
  const {target, url} = pending
  if (typeof target.contentWindow.snoodleLink !== "function") {
    notice.textContent = target.title + " is still loading"
    return
  }
  select(target.parentElement.id)
  clear()
  target.contentWindow.snoodleLink(url)
  target.focus()
}
