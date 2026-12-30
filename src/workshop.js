export const parts=[
 ['wheels','Casters','Speed & corner grip',6],
 ['steering','Steering','Tighter turns',4],
 ['boost','Soda thrusters','Nitro & acceleration',7],
 ['basket','Basket','Impact damping',4],
 ['magnet','Fish magnet','Pickup range',5]
]
export const extras={
  grip:['Handle','Midnight','Chilli','Turquoise','Sunrise','Grape'],
  paint:['Finish','Nickel','Copper','Graphite','Gold'],
  glow:['Underglow','Off','Honey','Ice','Pink'],
  flag:['Flag','None','Flying fish','Highveld bolt','Jozi checks ▰'],
  cap:['On foot','No visor','Jozi green','Jozi navy'],
  helmet:['Helmet','Sky blue','Chilli','Yellow','Midnight','Mint','Bubblegum'],
  scarf:['Scarf','Crimson','Ocean','Honey','Jade','Plum'],
  coat:['Coat','Tabby','Cocoa','Silver','Cream'],
  watch:['Watch','Gold','Silver','Copper','Onyx']
}
export const cost=(profile,id)=>parts.find(a=>a[0]===id)[3]*(1+profile[id])
// Free testing uses a separate set of installed levels. Switching it off
// restores the purchased setup without spending or refunding any fish.
export function equip(profile,key){
 if(key==='free'){
   const next=!profile.free
   const old=profile.free?'demo':'owned'
   profile[old]=Object.fromEntries(parts.map(([id])=>[id,profile[id]]))
   for(const [id] of parts)profile[id]=profile[next?'demo':'owned']?.[id]??0
   profile.free=next
 }else if(extras[key]){
   profile[key]=(profile[key]+1)%(extras[key].length-1)
 }else if(parts.some(a=>a[0]===key)){
   const price=cost(profile,key)
   if(!profile.free&&(profile[key]>=5||price>profile.fish))return false
   if(!profile.free)profile.fish-=price
   profile[key]=(profile[key]+1)%6
 }else return false
 return true
}
