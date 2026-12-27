import {check,Refusal,type Route} from "../core.ts"
import type {Screen} from "../life/home.ts"

type Target = {route:Route,detail:string}
export function widgetLink(url:URL,home:string|undefined,screen?:Screen):Target {
  const stale="This widget is out of date. Check your inbox in Snoodle."
  check(url.protocol==="snoodle:" && !url.username && !url.password && !url.port && !url.pathname && !url.hash,stale)
  const key=url.searchParams.get("home")
  if(url.hostname==="home" && !key)return {route:"home",detail:""}
  check(screen?.mode==="paired" && key && key===home,stale)
  const id=url.searchParams.get("id")
  const {letters,hug,invite}=screen.inbox
  switch(url.hostname){
    case "home":return {route:"home",detail:""}
    case "mail":
      check(id && letters.some(m=>m.id===id && m.from!==screen.seat && !m.item),stale)
      return {route:"notes",detail:"letter/"+id}
    case "game":
      check(invite && invite.status==="waiting" && invite.id===id,stale)
      return {route:"inbox",detail:"invite/"+id}
    case "hug":
      check(!id || hug?.id===id,stale)
      return hug ? {route:"inbox",detail:"hug/"+hug.id} : {route:"apartment",detail:""}
    default:throw new Refusal(stale)
  }
}
