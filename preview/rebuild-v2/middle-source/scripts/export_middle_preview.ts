import {writeFileSync,mkdirSync} from 'node:fs';
import {createBattleState,BattleSimulation} from '../src/engine/gameLoop';
import {InputManager} from '../src/engine/input';
import {middlePoseAt} from '../src/characters/middleTimeline';
(globalThis as any).window={addEventListener(){},removeEventListener(){}};
const s=createBattleState({mode:'practice',playerChar:'naruto',enemyChar:'sasuke',playerScroll:'bati',enemyScroll:'bati',difficulty:'genin',corePreview:true});
s.p1.x=400;s.p2.x=485;s.p1.orbs=s.p2.orbs=4;
const input=new InputManager(),sim=new BattleSimulation();input.beginPress('attack');
const records=[];
for(let i=0;i<120;i++){
 if(i===78)input.endPress('attack');
 sim.step(s,input,1/60);
 const a=s.p1,b=s.p2;
 records.push({time:i/60,pose:a.state==='attack'?middlePoseAt(a.comboStep,a.stateTimer):{name:'middle_palm',index:11},
  step:a.comboStep,attacking:a.state==='attack',timer:a.stateTimer,x:a.x,z:a.z,hits:a.hitCount,damage:a.comboDamage,
  foe:{x:b.x,z:b.z,vz:b.vz,state:b.state,timer:b.stateTimer,reaction:b.reaction,fold:!!b.moveSubFlags.corePalmReaction},
  particles:s.particles.filter(p=>p.kind==='core_impact').map(p=>({x:p.x,z:p.z,life:p.life,maxLife:p.maxLife,size:p.size}))});
}
mkdirSync('output/imagegen/rebuild-v2/review/middle-v7',{recursive:true});
writeFileSync('output/imagegen/rebuild-v2/review/middle-v7/simulation.json',JSON.stringify(records));
console.log('Exported actual fixed-step simulation',Math.max(...records.map(r=>r.hits)),'hits');
