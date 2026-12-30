/** Authored image poses and gameplay share the same contact times. */
export const MIDDLE_TIMELINES = [
  {name:'middle_jab',at:[0,.035,.075,.12,.20,.265],contact:.12,drive:.06,brake:.17,link:.265},
  {name:'middle_elbow',at:[0,.04,.09,.14,.22,.285],contact:.14,drive:.07,brake:.20,link:.285},
  {name:'middle_kick',at:[0,.045,.10,.17,.24,.30],contact:.17,drive:.09,brake:.21,link:.30},
  {name:'middle_palm',at:[0,.035,.07,.10,.13,.17,.21,.25,.30,.37,.45,.52],contact:.25,drive:.13,brake:.30,link:.58},
] as const;
export function middlePoseAt(step:number,time:number){
 const timeline=MIDDLE_TIMELINES[Math.max(0,Math.min(3,step-1))];let index=0;
 for(let i=1;i<timeline.at.length;i++)if(time+1e-8>=timeline.at[i])index=i;
 return {name:timeline.name,index};
}
