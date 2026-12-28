import {art} from "../art.ts"
import {check,safe} from "../core.ts"
import type {ServiceInfo} from "../life/api.ts"
import {button,header,mounted,paint,primary,row,secondary,title,type Mount} from "./design.ts"
import {input} from "./move.ts"

type Step = "menu" | "phones" | "review" | "verify" | "code" | "apple"
type Challenge = {key:string,testCode?:string}

// A lost phone can be disconnected without disrupting the other partner.
// Removal always needs a new sign-in, even on an already unlocked phone.
export const account:Mount = (root,ui) => {
  const {session,device}=ui
  const owner=session.status!.account
  const home=session.home
  let step:Step="menu"
  let current=true
  let email=""
  let code=""
  let methods:ServiceInfo|undefined
  let challenge:Challenge|undefined
  const valid=()=>current && owner===session.status?.account && home===session.home
  const caution=(markup:string)=>'<footer class="sn-footer sn-danger">'+markup+
    secondary("cancel","Keep my account")+'</footer>'
  const body=():string=>{
    switch(step) {
      case "menu":return art("home","sn-stamp")+title("Your account")+
        row("phones","mail","Sign out other phones","Keep using this phone and disconnect your other devices.","note")+
        row("review","notes","Delete account","Review what happens to your apartment and archive.")
      case "phones":return title("Sign out other phones?",
        "They’ll need your sign-in to come back. Your partner’s own account stays connected.")+
        primary("disconnect","Sign out other phones")+secondary("cancel","Cancel")
      case "review":return title("Delete your account?",
        "Your account, private archive and invitations will be permanently deleted. This can’t be undone.")+
        (home ? '<section class="sn-paper sn-stack"><h2>Both of you will move out</h2>'+
          '<p>Your apartment, inboxes and plans will close. Your partner keeps their own creations. No shared memories will be copied.</p>'+
          '<p>To save copies for your partner of memories you both chose to keep, unlink first.</p>'+
          secondary("keepsakes","Review keepsakes")+'</section>' : "")+
        '<p>Copies already saved to someone else’s archive and separate one-phone apartments stay as they are.</p>'+
        primary("continue","Verify it’s me")+secondary("cancel","Keep my account")
      case "verify":return title("Verify it’s you","Use the same sign-in you used for this account.")+
        (methods?.apple && device.apple ? button("apple","Verify with Apple","sn-primary apple-id") : "")+
        (methods?.email ? input("email","Your sign-in email",email,
          'type="email" autocomplete="email" autocapitalize="none" spellcheck="false"')+
          primary("sendCode","Get a deletion code") : "")+
        secondary("cancel","Keep my account")
      case "code":return title("Confirm deletion",challenge?.testCode?
        "No email was sent. Use this local test code to confirm deletion.":
        "Enter the eight-digit deletion code we sent to "+email+". It expires in 10 minutes.")+
        (challenge?.testCode?'<div class="test-code">Test code · '+safe(challenge.testCode)+'</div>':"")+
        input("otp","Deletion code",code,'inputmode="numeric" autocomplete="one-time-code" maxlength="8"')+
        caution(primary("erase","Delete my account"))+secondary("sendCode","Send another code")
      case "apple":return title("Delete permanently?",
        "Confirm with Apple to permanently delete your Snoodle account and disconnect your Apple sign-in.")+
        caution(primary("eraseApple","Delete my account"))
    }
  }
  const draw=()=>{
    if (!valid() || root.querySelector("input:focus")) return
    paint(root,header("Account")+'<div class="sn-body account-page">'+body()+"</div>")
  }
  const go=(next:Step)=>{
    step=next
    root.querySelector<HTMLInputElement>("input:focus")?.blur()
    draw()
    root.scrollTop=0
  }
  const listener=(event:Event)=>{
    if (!(event.target instanceof HTMLInputElement))return
    if(event.target.name==="email")email=event.target.value
    if(event.target.name==="otp")code=event.target.value
  }
  root.addEventListener("input",listener)
  return mounted(root,draw,async id=>{
    check(valid())
    switch (id) {
      case "back": if(step==="menu")return ui.back()
      // fall through
      case "cancel":
        code=email=""
        challenge=undefined
        return go("menu")
      case "phones":case "review":return go(id)
      case "keepsakes":go("menu");return ui.open("keepsakes")
      case "disconnect":
        await session.account("signOutOthers")
        ui.toast("Your other phones are signed out.")
        return go("menu")
      case "continue":
        methods=await device.api<ServiceInfo>("info",{})
        check(methods.email || (methods.apple && device.apple),"Open Snoodle on your iPhone to verify with Apple.")
        return go("verify")
      case "sendCode":
        challenge=await session.account<Challenge>("begin",{method:"email",email})
        code=""
        return go("code")
      case "apple":return go("apple")
      case "eraseApple":{
        const {key}=await session.account<Challenge>("begin",{method:"apple"})
        const credentials=await device.confirmAppleDeletion(key)
        check(valid(),"Your account changed. Review it before deleting.")
        await session.account("delete",{key,...credentials})
        break
      }
      case "erase":
        check(challenge && step==="code" && /^\d{8}$/.test(code.trim()),"Enter all eight digits of the deletion code.")
        await session.account("delete",{key:challenge.key,proof:code.trim()})
        break
      default:return
    }
    ui.toast("Your account was deleted.")
  },ui.warning,()=>{
    current=false
    root.removeEventListener("input",listener)
  })
}
