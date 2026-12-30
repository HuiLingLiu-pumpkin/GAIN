/* GAIN visual story. Synthetic three-class probabilities; Eq. (11–14), not model inference. */
(() => {
'use strict';
const root=document.getElementById('gain-story'); if(!root)return;
const s=[.65,.25,.10], q=[.25,.65,.10], names=['Fox','Cat','Bird'], ids=['fox','cat','bird'];
const cases=[
 {e:[.75,.15,.10],title:'Retain the source',desc:'The evidence does not support moving toward the proposed correction.',kind:'source'},
 {e:[.45,.45,.10],title:'Apply a partial correction',desc:'The evidence supports only an intermediate point between the two predictions.',kind:'mixed'},
 {e:[.15,.75,.10],title:'Adopt the full proposal',desc:'The evidence supports the proposed correction strongly enough to reach the target endpoint.',kind:'target'}
];
const xi=q.map((v,k)=>Math.log(v/s[k]));
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const path=l=>{const w=s.map((v,i)=>v*Math.exp(l*xi[i])),z=w.reduce((a,b)=>a+b,0);return w.map(v=>v/z)};
const optimum=e=>{const g=dot(e,xi),der=l=>g-dot(path(l),xi);if(der(0)<=0)return 0;if(der(1)>=0)return 1;let a=0,b=1;for(let j=0;j<50;j++){const m=(a+b)/2;if(der(m)>0)a=m;else b=m}return(a+b)/2};
const get=sel=>root.querySelector(sel);let current=1,raf=0,first=true;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
const flows=[get('[data-gs-source-path]'),get('[data-gs-target-path]')];
const particleGroup=get('[data-gs-particles]');
const beads=flows.map((_,i)=>Array.from({length:3},()=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('fill',i===0?'#fff1d6':'#ede3ff');c.setAttribute('stroke',i===0?'#c08c5b':'#9a84cb');c.setAttribute('stroke-width','.7');particleGroup.append(c);return c;}));
function pos(l,progress=1){root.style.setProperty('--gs-travel',`${l*100}%`);const target=optimum(cases[current].e);get('[data-gs-marker]').textContent=Math.abs(l-target)<.00001?`λ* = ${target.toFixed(2)}`:`λ = ${l.toFixed(2)}`;
  const weights=[1-l,l];get('.gs-flow').setAttribute('aria-label',`Source log-probability weight ${Math.round(weights[0]*100)} percent, proposal ${Math.round(weights[1]*100)} percent, lambda ${l.toFixed(2)}`);get('[data-gs-sw]').textContent=`${Math.round(weights[0]*100)}%`;get('[data-gs-tw]').textContent=`${Math.round(weights[1]*100)}%`;
  flows.forEach((f,i)=>{const w=weights[i];f.style.strokeWidth=String(w*12);f.style.opacity=w>1e-6?String(.5+.45*w):'0';const len=f.getTotalLength();beads[i].forEach((c,k)=>{const u=(progress*1.1+k/3)%1,pt=f.getPointAtLength(u*len);c.setAttribute('cx',pt.x);c.setAttribute('cy',pt.y);c.setAttribute('r',String(1.5+w*2));c.style.opacity=progress<1&&w>.02?String(.8*w+.15):'0';});});
}
function pulse(){const node=get('.gs-node');node.classList.remove('gs-illum');void node.offsetWidth;node.classList.add('gs-illum');}
function play(){stop();const target=optimum(cases[current].e);if(reduced.matches){pos(target);pulse();return;}pos(0,0);const start=performance.now();const tick=t=>{const a=Math.min(1,(t-start)/950),u=1-Math.pow(1-a,3);pos(u*target,a);if(a<1)raf=requestAnimationFrame(tick);else{raf=0;pulse();}};raf=requestAnimationFrame(tick);}
function choose(i,animate=true){current=i;root.dataset.regime=String(i);const c=cases[i],l=optimum(c.e),p=path(l);root.querySelectorAll('[data-gs-case]').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));root.querySelectorAll('[data-gs-evidence]').forEach((el,k)=>{el.querySelector('svg').style.setProperty('--orb-size',`${18+53*Math.sqrt(c.e[k])}px`);el.querySelector('span').textContent=`${names[k]} ${Math.round(c.e[k]*100)}%`;});get('[data-gs-verdict]').textContent=c.title;get('[data-gs-explain]').textContent=c.desc;root.querySelectorAll('[data-gs-final]').forEach((el,k)=>el.querySelector('span').textContent=`${(100*p[k]).toFixed(1)}%`);if(animate)play();else pos(l);const openDetails=document.querySelector('#teaser .go-details[open]');if(openDetails){const b=openDetails.querySelector(`[data-case="${i}"]`);if(b)b.click();}}
root.querySelectorAll('[data-gs-case]').forEach((btn,i)=>btn.addEventListener('click',()=>choose(i)));
get('[data-gs-replay]').addEventListener('click',play);
// Match the selected example when the detailed numerical demo is opened.
const details=document.querySelector('#teaser .go-details');if(details)details.addEventListener('toggle',()=>{if(details.open){const btn=details.querySelector(`[data-case="${current}"]`);if(btn)btn.click();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();pos(optimum(cases[current].e));}});
choose(current,false);
if('IntersectionObserver' in window && !reduced.matches){const observer=new IntersectionObserver(entries=>{if(first&&entries.some(e=>e.isIntersecting)){first=false;observer.disconnect();play();}},{threshold:.45});observer.observe(root);}
})();
