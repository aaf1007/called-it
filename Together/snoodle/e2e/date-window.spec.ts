import {expect,test} from "@playwright/test"
import {engine} from "../library.ts"
import {apartments} from "../service/apartments.ts"
import {Database} from "../service/database.ts"
import {tap} from "./phones.ts"
import type {State} from "../dates/server.ts"

test("each phone can keep its mission open through a date and an expired counteroffer",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,isMobile:true,hasTouch:true,timezoneId:"Asia/Tokyo"})
  const phones=[page,guest]
  const checked=[0,0]
  const db=new Database(":memory:")
  const api=apartments(db,engine)
  const start=Date.parse("2026-12-28T06:00:00Z")
  let now=start-60_000
  const home=engine.create({name:"Mia",character:0,sofa:"mint",zone:"America/Vancouver",
    pick:null,surprise:null},"Sam","paired",now)
  const dates=home.features.dates as State
  dates.jar.push({id:"movie",version:0,time:null,offer:null})
  const book=(seat:0|1,type:string,at?:number)=>engine.apply(home,seat,{
    area:"dates",action:{type,id:"movie",version:dates.jar[0].version,at}
  },now)
  book(0,"suggest",start)
  book(1,"accept")
  book(1,"suggest",start+3600_000)
  db.open(home,"mia","sam")
  const press=(phone:typeof page,name:string)=>phone.getByRole("button",{name,exact:true}).tap()
  try{
    await Promise.all(phones.map(async(phone,index)=>{
      await phone.addInitScript(()=>localStorage.setItem("snoodle.session","test"))
      await phone.route("**/v1/sync",async route=>{
        const requestTime=now
        await route.fulfill({json:api.request(index?"sam":"mia",route.request().postDataJSON(),requestTime)})
        checked[index]=requestTime
      })
      await phone.goto("/app")
      await tap(phone,"play","dates")
      await phone.locator('[data-date-action="jar"]').first().tap()
      await phone.locator('[data-date-action="slip"]').tap()
      const plan=phone.locator(".plan-body")
      await expect(plan).toContainText("Still on for")
      await expect(plan).not.toContainText(/Pick the film|Pack a surprise/)
      await press(phone,"Open my mission")
    }))
    for(const time of [start,start+3600_000]){
      now=time
      await expect.poll(()=>checked).toEqual([time,time])
      await expect(page.locator(".plan-body h2")).toHaveText("Pick the film")
      await expect(guest.locator(".plan-body h2")).toHaveText("Pack a surprise")
    }
    await press(guest,"Hide my mission")
    await expect(guest.locator(".plan-body")).toContainText("passed without a reply")
    await expect(guest.locator(".caption")).toHaveText("Date started")
    await press(guest,"Open my mission")
    await expect(guest.locator(".plan-body h2")).toHaveText("Pack a surprise")
    now=start+12*3600_000
    for(const phone of phones){
      await expect(phone.locator(".caption")).toHaveText("Past date")
      await expect(phone.locator(".plan-body")).not.toContainText(/mission|Pick the film|Pack a surprise/)
    }
  }finally{
    await Promise.all(phones.map(phone=>phone.unrouteAll({behavior:"wait"})))
    await guest.close()
    db.close()
  }
})
