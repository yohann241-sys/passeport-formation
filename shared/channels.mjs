const lower=v=>String(v||'').trim().toLowerCase();
export function addressedTo(item,actor){return item.audience?.roles?.includes(actor.role)||actor.academy&&item.audience?.roles?.includes('academie')||!!actor.email&&item.audience?.emails?.some(e=>lower(e)===actor.email);}
export function canReadMessage(item,actor){return item.senderId===actor.id||addressedTo(item,actor);}
export const canReceiveNotifications=actor=>actor.academy===true||actor.role==='dch';
export function canReadNotification(item,actor){return canReceiveNotifications(actor)&&(!item.academyOnly||actor.academy)&&(item.includeActor||item.actorId!==actor.id)&&addressedTo(item,actor);}
export function channelsFor(doc,actor){return {messages:structuredClone((doc.messages||[]).filter(m=>canReadMessage(m,actor))),notifications:structuredClone((doc.notifications||[]).filter(n=>canReadNotification(n,actor)))};}
