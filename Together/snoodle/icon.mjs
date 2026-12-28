import {mkdir,writeFile} from "node:fs/promises"
import sharp from "sharp"
import {E,G,R,face,coat,gem,shine,svg} from "../../Design/Snoodle/artwork.mjs"

const directory = new URL("../../App/Assets.xcassets/SnoodleIcon.appiconset/",import.meta.url)
const background = '<defs><linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">'+
  '<stop stop-color="#86ddff"/><stop offset="1" stop-color="#2b9cf4"/></linearGradient></defs>'+
  R(0,0,200,200,0,"url(#sky)")+E(99,174,147,"#ffffff29",142)
const pair = E(31,185,76,coat[0],69)+E(170,183,73,coat[1],77)+
  G(55,96,face(0,"open"),1.17,10)+G(149,88,face(1,"happy"),1.26,-9)
const gift = gem(100,146,1.84)+
  G(63,151,E(0,4,19,"#db7a652d",15)+E(0,0,19,coat[0],16),1,-14)+
  G(137,151,E(0,4,19,"#ba67253b",15)+E(0,0,19,coat[1],16),1,14)
const illustration = svg(background+shine(86,27,.91)+shine(104,39,.56)+pair+gift,"0 0 200 200")
await mkdir(directory,{recursive:true})
const icon = await sharp(Buffer.from(illustration),{density:720}).resize(1024).removeAlpha().png().toBuffer()
await writeFile(new URL("icon.png",directory),icon)
await writeFile(new URL("Contents.json",directory),JSON.stringify({
  images:[{filename:"icon.png",idiom:"universal",platform:"ios",size:"1024x1024"}],
  info:{author:"xcode",version:1},
},null,2)+"\n")
