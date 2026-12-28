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

// This launcher has its own loopback-only server. Create the sample through the
// same account and invitation handlers as the phones, without a login shortcut.
async function request(path, params, session) {
  const headers = {"content-type":"application/json"}
  if (session) headers.authorization = "Bearer " + session
  const reply = await fetch("/v1/" + path, {
    method:"POST", headers, body:JSON.stringify(params), redirect:"error", signal:AbortSignal.timeout(8000),
  })
  if (reply.status === 401 && path === "sync" && !params.command) return {}
  if (!reply.ok) throw Error("Local playtest unavailable")
  return reply.json()
}
async function temporaryAccount() {
  const email = crypto.randomUUID() + "@example.test"
  const {key, testCode} = await request("begin", {method:"email", email})
  if (!testCode) throw Error("Missing sandbox code")
  return (await request("verify", {key, proof:testCode})).session
}
const phoneKey = (id, demo) => "?phone=" + id + (demo ? "&demo=1" : "")
const accountKey = id => "snoodle.session" + phoneKey(id, true)
const hasPair = () => ["A","B"].every(id => sessionStorage.getItem(accountKey(id)))
async function stillTogether() {
  if (!hasPair()) return false
  const [a,b] = await Promise.all(["A","B"].map(id => request("sync", {}, sessionStorage.getItem(accountKey(id)))))
  return a.apartment?.id && a.apartment.id === b.apartment?.id
}
async function createPair() {
  const info = await request("info", {})
  if (!info.sandbox || info.origin !== location.origin) throw Error("Only for the local sandbox")
  const [mia, sam] = await Promise.all([temporaryAccount(), temporaryAccount()])
  const setup = {
    name:"Mia", character:0, sofa:"lilac", zone:Intl.DateTimeFormat().resolvedOptions().timeZone, pick:0,
    surprise:{
      item:{kind:"note", text:"I saved you the warm side of the sofa. Loser at Word Bloom makes the tea."},
      reveal:{method:"hunt", spot:1},
    },
  }
  const owner = await request("sync", {
    id:crypto.randomUUID(), command:{type:"create", access:"instant", setup},
  }, mia)
  const guest = await request("sync", {
    id:crypto.randomUUID(), command:{type:"request", key:owner.invitation.key, name:"Sam"},
  }, sam)
  if (!guest.apartment) throw Error("Could not pair")
  for (const [id, value] of [["A",mia],["B",sam]]) {
    sessionStorage.removeItem("snoodle.v1" + phoneKey(id,true))
    sessionStorage.setItem(accountKey(id),value)
  }
}
const shortcut = document.querySelector("#demo")
const problem = document.querySelector("#problem")
function loadPhones(demo) {
  clear()
  select("A")
  problem.hidden = true
  sessionStorage.setItem("snoodle.demo", String(demo))
  for (const phone of phones) {
    const {id} = phone.parentElement
    phone.parentElement.querySelector("span").textContent = demo
      ? (id === "A" ? "Mia" : "Sam") : id.toLowerCase() + "@example.test"
    phone.contentWindow.location.replace("/app" + phoneKey(id,demo))
  }
  shortcut.textContent = demo ? "My phones" : "Try Mia & Sam"
}
shortcut.onclick = async () => {
  const demo = sessionStorage.getItem("snoodle.demo") !== "true"
  shortcut.disabled = true
  try {
    if (demo && !await stillTogether()) {
      shortcut.textContent = "Pairing…"
      await createPair()
    }
    loadPhones(demo)
  } catch {
    shortcut.textContent = demo ? "Try Mia & Sam" : "My phones"
    problem.textContent = "Couldn’t load those phones. Check that the playtest is still running in Terminal and try again."
    problem.hidden = false
  } finally {
    shortcut.disabled = false
  }
}
loadPhones(sessionStorage.getItem("snoodle.demo") === "true" && hasPair())
