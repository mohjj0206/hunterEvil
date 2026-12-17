export const MONSTER_BEHAVIORS = {
  berserk:{speed:1.55,detect:340,style:"melee"},
  wolf:{speed:1.45,detect:320,style:"melee"},
  slime:{speed:.72,detect:220,style:"melee"},
  armored:{speed:.68,detect:300,style:"melee"},
  poison:{speed:1.05,detect:340,style:"ranged"},
  frost:{speed:.95,detect:350,style:"ranged"},
  curse:{speed:.9,detect:360,style:"ranged"},
  drain:{speed:1.1,detect:320,style:"melee"},
  dragon:{speed:1.2,detect:390,style:"ranged"},
  default:{speed:1,detect:280,style:"melee"}
};
export function getMonsterBehaviorProfile(monster){
  const profile=MONSTER_BEHAVIORS[monster?.trait]||MONSTER_BEHAVIORS.default;
  const boss=!!monster?.boss;
  return {...profile,speed:profile.speed*(boss?.78:1),detect:profile.detect+(boss?70:0),preferredRange:profile.style==="ranged"?(boss?145:118):42};
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function advanceMonsterBehavior(monster,hunters=[],tick=0,pack=[]){
  if(!monster||monster.alive===false||monster.hp<=0)return {state:"dead",target:null,moved:false};
  const profile=getMonsterBehaviorProfile(monster);
  const living=hunters.filter(h=>h.hp>0);
  if(!Number.isFinite(monster.homeX))monster.homeX=monster.x||0;
  if(!Number.isFinite(monster.homeY))monster.homeY=monster.y||0;
  let target=living.find(h=>h.id===monster.aggroTargetId);
  if(target&&Math.hypot(target.x-monster.x,target.y-monster.y)>profile.detect*1.45)target=null;
  if(!target&&monster.packAlertUntilTick>=tick){
    target=living.find(h=>h.id===monster.packTargetId&&Math.hypot(h.x-monster.x,h.y-monster.y)<=profile.detect*1.3)||null;
    if(target)monster.aggroTargetId=target.id;
  }
  if(!target){
    target=living.map(h=>({h,d:Math.hypot(h.x-monster.x,h.y-monster.y)}))
      .filter(x=>x.d<=profile.detect).sort((a,b)=>a.d-b.d)[0]?.h||null;
    if(target){
      monster.aggroTargetId=target.id;
      // Nearby pack members become alert to the same intruder. Alert has a
      // short leash and expires so a single pull cannot drag an entire zone.
      for(const ally of pack){
        if(ally===monster||ally.alive===false||ally.hp<=0)continue;
        if(Math.hypot((ally.x||0)-monster.x,(ally.y||0)-monster.y)<=112){
          ally.packTargetId=target.id;
          ally.packAlertUntilTick=tick+42;
        }
      }
    }else{
      monster.aggroTargetId=null;
      if(monster.packAlertUntilTick<tick){monster.packTargetId=null;}
    }
  }
  let dx=0,dy=0,state="patrol",desired=profile.preferredRange;
  const fleeing=Number.isFinite(monster.packRetreatUntilTick)&&tick>=Number(monster.packRageUntilTick||0)&&tick<monster.packRetreatUntilTick;
  if(fleeing){dx=monster.homeX-monster.x;dy=monster.homeY-monster.y;state="flee";target=null;}
  else if(target){
    dx=target.x-monster.x;dy=target.y-monster.y;
    const distance=Math.hypot(dx,dy)||1;
    if(profile.style==="ranged"&&distance<desired*.62){dx=-dx;dy=-dy;state="retreat";}
    else if(distance>desired*1.18)state="pursue";
    else {state=profile.style==="ranged"?"kite":"stalk";const side=((tick+String(monster.id).length)%2?1:-1);const x=dx;dx=-dy*side*.35;dy=x*side*.35;}
  }else{
    const phase=(tick*.035+(String(monster.id).length*1.7));
    const tx=monster.homeX+Math.cos(phase)*24,ty=monster.homeY+Math.sin(phase*1.3)*18;
    dx=tx-monster.x;dy=ty-monster.y;
    if(Math.hypot(dx,dy)>5)state="patrol";else state="idle";
  }
  const distance=Math.hypot(dx,dy);
  let moved=false;
  if(distance>1.5){
    const step=Math.min(profile.speed,distance);
    monster.x=clamp((monster.x||0)+dx/distance*step,18,982);
    monster.y=clamp((monster.y||0)+dy/distance*step,18,542);
    moved=true;
  }
  monster.behaviorState=state;
  monster.behaviorTargetId=target?.id||null;
  monster.behaviorTick=tick;
  return {state,target,moved,distance:target?Math.hypot(target.x-monster.x,target.y-monster.y):null};
}
