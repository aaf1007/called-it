import {art} from "../art.ts"
import {Busy, check, Closed, safe, type Mounted} from "../core.ts"
import type {Invitation,ServiceInfo} from "../life/api.ts"
import {nickname} from "../life/setup.ts"
import {button,header,mounted,primary,row,scene,secondary,title,type UI} from "./design.ts"
import {fresh,Offline} from "./device.ts"
import {access,keyFromLink,keyPage} from "./key.ts"
import {input,moveAction,movePage,pen,publishSetup,stops,type Stop} from "./move.ts"
import "./entrance.css"
import "./move.css"

type Stage = Stop | "hello" | "paste" | "accept" | "access" | "sent" | "sign" | "code" | "closed" | "logout"
const isMove = (step:string): step is Stop => stops.some(s => s === step)
type Challenge = {key:string,testCode?:string}
type Intent = "restore" | "create" | "join"

export function entrance(root:HTMLElement,ui:UI):Mounted {
  const {device,session} = ui
  const data = device.data
  const d = data.draft
  const inner = document.createElement("div")
  inner.className = "sn-entrance"
  root.replaceChildren(inner)
  const canRenew = () => !!(data.welcomeOwner && data.welcomeOwner === session.status?.account && d.name)
  let stage:Stage = session.status?.invitation ? "sent" : data.key ? "paste" : canRenew() ? "closed" : "hello"
  let local = false
  let incoming: Invitation | undefined
  let info: ServiceInfo | undefined
  let purpose: Intent = "restore"
  let code: Challenge | undefined
  let email = ""
  let otp = ""
  let checkKey = ""
  let disposed = false
  let checking = false
  const save = () => { void device.save().catch(ui.warning) }
  function go(step:Stage) {
    if (disposed) return
    const moved = stage !== step
    stage = step
    draw()
    if (moved) root.scrollTop = 0
  }
  function hello() {
    const signed = session.status
    const online = !!device.origin
    const back = data.local ? primary("resume","Resume on one phone"):""
    const history = signed?.archives ? row("archive","notes","My private archive","Only you can see these copies.","note"):""
    return scene(d,false) + '<section class="sn-body entry-welcome">'+
      title(signed ? "Make a home for two" : "A little more us.",
        signed ? "You’re signed in. Create an apartment or use the key your partner sent." :
          "Play a quick game, leave a note and make a place that’s yours.") +
      (signed && purpose==="restore" && !signed.archives ?
        "<p>Expected an apartment? Sign out and use the same email or Apple account you used to move in.</p>" : "")+
      '<div class="sn-stack">' + back +
      (online ? row("createHome","home","Create an apartment","Decorate first, then invite your partner.")+
        row("paste","mail","I have a spare key","Open an invitation or recovery link.","note") : "")+
      (!data.local && !signed ? row("local","play","Share one phone","Play offline and take private turns.","game"):"")+
      (device.native ? row("nearby","play","Play nearby","Two phones on the same Wi-Fi. No account needed.","question"):"")+
      history + (signed ? secondary("account","Account") : "") + '</div><footer class="sn-footer">'+
      (online ? secondary(signed?"logout":"restore",signed?"Sign out":"Already paired? Sign in") : "")+
      (device.native ? secondary("classics","Original date-night games"):"")+"</footer></section>"
  }

  function sign() {
    if (stage === "code" && code) return title("Check your email",code.testCode ?
      "Use this local test code. No email was sent." : "Enter the eight-digit code we sent to " + email + ".")+
      (code.testCode ? '<div class="test-code">Test code · '+safe(code.testCode)+'</div>' : "")+
      input("otp","One-time code",otp,'inputmode="numeric" autocomplete="one-time-code" maxlength="8"')+
      primary("verify","Sign in")+secondary("email","Send another code")+secondary("methods","Change sign-in method")
    const sandbox = info?.sandbox
    return title("Sign in to Snoodle",purpose === "join" ? "Signing in won’t accept the invitation." :
      purpose === "create" ? "Your welcome is saved on this phone. Sign in to create a spare key." :
      "Use your original sign-in to get your home and inbox back.")+
      (info?.apple && device.apple ? button("apple","Continue with Apple","sn-primary apple-id") : "")+
      (info?.email ? (sandbox ? '<div class="test-code">Local test · Use a unique @example.test address. No email is sent.</div>' : "")+
        input("email","Email address",email,'type="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="'+
          (sandbox?"name@example.test":"you@example.com")+'"')+primary("email","Email me a code") : "")+
      (purpose === "restore" ? secondary("paste","Use a partner recovery key") : "")
  }
  function body() {
    if (stage === "logout") return title("Sign out on this phone?",
      "Unsent notes and drafts saved only on this phone will be erased. Your account and private archive will stay.")+
      secondary("cancelLogout","Stay signed in")+primary("confirmLogout","Sign out")
    if (stage === "paste") return title("Use a spare key","Paste the invitation you received. You’ll decide whether to join.")+
      input("link","Invitation link",checkKey,'autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste link"')+
      primary("look","Check invitation")+secondary("back","Not now")
    if (stage === "accept" && incoming) {
      const recovery = incoming.kind === "recovery"
      const ask = incoming.access === "ask"
      const help = recovery ? "Your partner must approve the change. Earlier messages won’t move here. Your old phones will sign out and lose unsent drafts." :
        ask ? "Ask your partner to approve your knock. Compare the two stickers before moving in." :
          "This key opens the door right away. Only accept if it came from your partner."
      return title(recovery?"Return with a new account?":"Move in together?",help)+
        input("guestName","Your name",data.guestName ?? "",'maxlength="24" autocomplete="off"')+
        primary("request",device.signed ? (recovery?"Ask for help":ask?"Ask to move in":"Move in now") : "Sign in to continue")+
        secondary("decline","Not now")
    }
    if (stage === "sign" || stage === "code") return sign()
    if (stage === "access") return access(d)
    if (stage === "sent" && session.status?.invitation) {
      const own=session.status.invitation
      const waiting=data.key && data.key!==own.key ?
        '<aside class="sn-paper" role="status"><b>Another spare key is waiting</b><p>'+
        (own.side==="owner"?"Cancel your invitation":"Withdraw your request")+
        ' to review it. You’ll choose whether to join.</p>'+secondary("dismissKey","Forget the other key")+"</aside>" : ""
      return waiting+keyPage(own,device.origin,device.native,device.preview)+secondary("account","Account")+secondary("logout","Sign out")
    }
    if (canRenew() && !incoming) return title("Your spare key is closed",
      "Your welcome is still here. Choose how your partner can join and share a fresh link.")+
      primary("renew","Make a new key")+secondary("edit","Edit my welcome")+secondary("back","Back to Snoodle")
    return title("This key is closed","It may have expired or been canceled. Ask your partner for a new link.") +
      primary("back","Back to Snoodle")+secondary("paste","Check a different key")
  }
  function draw() {
    if (disposed) return
    if (data.key && data.key===session.status?.invitation?.key) {
      delete data.key
      delete data.guestName
      save()
    }
    if (session.status?.invitation && stage !== "logout") stage = "sent"
    else if (stage === "sent") {
      stage = data.key ? "paste" : "closed"
      if(data.key) {
        checkKey=data.key
        void look(data.key,true).catch(ui.warning)
      }
    }
    if (stage === "hello") inner.innerHTML = hello()
    else if (isMove(stage)) inner.innerHTML = movePage(stage,d,local)
    else {
      const full = stage === "access"
      const picture = stage === "accept" || stage === "paste" || stage === "closed" ? "home" : "mail"
      const top = full ? scene(d,true) : (stage === "sent" ? '<div class="sn-brand sent-logo">snoodle</div>' : header("Snoodle"))
      inner.innerHTML = top + '<section class="sn-body entry-'+stage+'">' +
        (full || stage==="sent" ? "" : art(picture,"sn-stamp"))+ body()+'</section>'
    }
    const canvas = inner.querySelector<SVGSVGElement>(".move-pad .sketch")
    if (canvas) pen(canvas,d.drawing,save)
  }

  async function look(key:string,continueToAccept:boolean) {
    if (checking && !continueToAccept) return
    checking = true
    try {
      const view = await session.peek(key)
      if (disposed || data.key !== key) return
      incoming = view
      if (continueToAccept) go("accept")
    } catch (err) {
      if (disposed || data.key !== key) return
      if (err instanceof Closed) {
        delete data.key
        incoming = undefined
        save()
        go("closed")
      } else throw err
    } finally { checking = false }
  }
  async function login(intent:Intent) {
    purpose = intent
    info = await device.api<ServiceInfo>("info",{})
    go("sign")
  }
  async function verify(key:string,proof:string) {
    await device.api("verify",{key,proof})
    code = undefined
    otp = ""
    // The code has been used. A failed first sync must resume the next step.
    stage = purpose === "create" ? "access" : purpose === "join" && incoming ? "accept" : "hello"
    await session.refresh()
    if (disposed || session.screen || session.status?.invitation) return
    if (purpose === "join" && data.key) return look(data.key,true)
    go(purpose === "create" ? "access":"hello")
  }
  async function handle(id:string) {
    device.haptic()
    if (isMove(stage)) {
      const next = moveAction(stage,d,local,id)
      await device.save()
      if (next !== "done") return go(next)
      if (!local) return go("access")
      await session.startLocal(publishSetup(d),d.partner)
      data.draft = fresh()
      save()
      return
    }
    const invite = session.status?.invitation
    switch (id) {
      case "resume":
        data.useLocal = true
        try { await device.save() }
        catch { data.useLocal=false; throw new Error("Couldn’t resume on this phone.") }
        ui.hold()
        await session.refresh()
        return
      case "account":return ui.open("account")
      case "archive": await session.refresh(true); ui.open("keepsakes","archive"); return
      case "createHome": case "local": local = id === "local";return go("make")
      case "renew": check(canRenew());local=false;return go("access")
      case "edit": local=false;return go("make")
      case "classics": return device.classics()
      case "nearby": return device.nearby()
      case "paste": delete data.welcomeOwner;checkKey = "";return go("paste")
      case "look":
        data.key = keyFromLink(checkKey,device.origin)
        await device.save()
        return look(data.key,true)
      case "restore": return login("restore")
      case "request": {
        data.guestName = nickname(data.guestName)
        if (!device.signed) return login("join")
        check(data.key && incoming)
        const key=data.key
        await session.command({type:"request",name:data.guestName,key})
        if(data.key===key) {
          delete data.key
          save()
          if(session.status?.invitation)draw()
        }
        return
      }
      case "ask": case "instant": d.access = id;save();return draw()
      case "create":
        if (!device.signed) return login("create")
        return session.command({type:"create",access:d.access,setup:publishSetup(d)})
      case "cancel": case "withdraw": case "approve": case "confirm":
        check(invite)
        await session.command({type:id,id:invite.id,knock:invite.knock})
        if (data.key && !session.status?.invitation) return
        if (id === "cancel") go(invite.side === "owner" && d.name ? "access" : "hello")
        if (id === "withdraw") go("hello")
        return
      case "dismissKey":
        delete data.key
        delete data.guestName
        incoming=undefined
        save()
        return draw()
      case "share": case "copy":
        check(invite?.key)
        await device.share(invite.key,id === "copy")
        if (id === "copy") ui.toast(device.preview?"Invite ready above the phones":"Link copied")
        return
      case "methods": return go("sign")
      case "apple": {
        const apple = await device.api<Challenge>("begin",{method:"apple"})
        return verify(apple.key,await device.appleProof(apple.key))
      }
      case "email":
        code = await device.api<Challenge>("begin",{method:"email",email})
        otp = ""
        return go("code")
      case "verify": check(code); return verify(code.key,otp.trim())
      case "logout":return go("logout")
      case "cancelLogout":return go("hello")
      case "confirmLogout":
        check(stage==="logout")
        await session.exit()
        return go("hello")
      case "back":
        if (stage === "logout") return go("hello")
        if (stage === "sign" || stage === "code") {
          code = undefined
          otp = ""
          if (purpose === "create") return go("access")
          if (purpose === "join" && incoming) return go("accept")
        }
        if (stage === "paste" && data.key && incoming) return go("accept")
        // fall through
      case "decline":
        if (stage === "closed") delete data.welcomeOwner
        delete data.key
        incoming = undefined
        save()
        return go("hello")
    }
  }

  inner.oninput = e => {
    if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) return
    const {name,value} = e.target
    if (name === "email") email = value
    else if (name === "otp") otp = value
    else if (name === "link") checkKey = value
    else {
      if (name === "guestName") data.guestName = value
      if (name === "name" || name === "partner" || name === "text") d[name] = value
      if (name === "clue") d.clues[d.spot] = value
      save()
    }
  }
  const checkInvite = () => {
    if (!data.key || session.status?.invitation || document.hidden) return
    if (stage === "accept" || (purpose === "join" && (stage === "code" || stage === "sign")))
      void look(data.key,false).catch(e => {if (!(e instanceof Offline || e instanceof Busy)) ui.warning(e)})
  }
  const timer = window.setInterval(checkInvite,10_000)
  if (data.key && stage === "paste") {
    checkKey = data.key
    void look(data.key,true).catch(ui.warning)
  }
  return mounted(inner,draw,handle,ui.warning,() => {disposed=true;window.clearInterval(timer)})
}
