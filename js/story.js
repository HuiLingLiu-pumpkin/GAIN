/* GAIN V1.4 — causal batch timeline, shared history, three cases; no controls or math panel.
 * The final distributions are computed along the normalized geometric evidence path.
 * Short autoplay on entry; all final states remain visible after playback.
 */
(() => {
  'use strict';
  const root=document.getElementById('gain-story');
  if(!root || !root.classList.contains('g3-story'))return;
  const names=['Fox','Cat','Bird'];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const dot=(a,b)=>a.reduce((n,v,k)=>n+v*b[k],0);
  const argmax=p=>p.indexOf(Math.max(...p));
  function model(s,q,e){
    const xi=q.map((x,k)=>Math.log(x/s[k]));
    const path=l=>{const w=s.map((v,k)=>v*Math.exp(l*xi[k]));const z=w.reduce((a,b)=>a+b,0);return w.map(v=>v/z);};
    const G=dot(e,xi), d=l=>G-dot(path(l),xi);
    let l=0;
    if(!xi.every(x=>Math.abs(x)<1e-12)){
      if(d(0)<=0)l=0;else if(d(1)>=0)l=1;else{
        let a=0,b=1;
        for(let i=0;i<48;i++){const m=(a+b)/2;if(d(m)>0)a=m;else b=m;}
        l=(a+b)/2;
      }
    }
    return {path,lambda:l};
  }
  const rows=[...root.querySelectorAll('[data-g3-row]')].map(el=>{
    const s=JSON.parse(el.dataset.source),q=JSON.parse(el.dataset.proposal),e=JSON.parse(el.dataset.evaluator);
    const m=model(s,q,e), tokens=[...el.querySelectorAll('[data-token]')], beads=[...el.querySelectorAll('.g3-bead')];
    const result=el.querySelector('[data-result-class]'), group=el.querySelector('.g3-tokens');
    return {el,s,q,e,...m,tokens,beads,result,group};
  });
  const scale=p=>.41+.61*Math.sqrt(p);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>x*x*(3-2*x);
  function showPrediction(r,p,final){
    const k=argmax(p);
    r.tokens.forEach((t,j)=>{t.style.setProperty('--token-scale',scale(p[j]).toFixed(4));t.dataset.dominant=String(k===j);});
    if(r.result.textContent!==names[k])r.result.textContent=names[k];
    if(final){r.group.setAttribute('aria-label','Illustrative final distribution: '+p.map((v,j)=>`${names[j]} ${(v*100).toFixed(1)}%`).join(', '));}
  }
  const cubic=(a,b,c,d,t)=>{const u=1-t;return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d;};
  function bead(r,j,progress,opacity){
    const b=r.beads[j];
    if(opacity<=0){b.style.opacity='0';return;}
    const t=clamp(progress);
    let x,y;
    if(j===0){x=cubic(2,27,38,60,t);y=cubic(11,11,13,26,t);}
    else if(j===1){x=cubic(2,27,38,60,t);y=cubic(42,42,39,26,t);}
    else{x=136+48*t;y=26;}
    b.setAttribute('cx',x.toFixed(2));b.setAttribute('cy',y.toFixed(2));b.style.opacity=String(clamp(opacity));
  }
  let raf=0, running=false, inView=false;
  const CONTEXT=1200, STEP=1150, DURATION=1900; // Fixed history first; then staggered sample-wise illustration.
  function finalRow(r){r.el.dataset.active='false';r.el.dataset.phase='done';r.beads.forEach(b=>b.style.opacity='0');showPrediction(r,r.path(r.lambda),true);}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;running=false;root.dataset.playing='false';root.dataset.context='done';root.querySelectorAll('[data-g4-current]').forEach(el=>el.dataset.active='false');rows.forEach(finalRow);}
  function animateRow(r,elapsed){
    if(elapsed<0){r.el.dataset.active='false';r.el.dataset.phase='pending';r.beads.forEach(b=>b.style.opacity='0');return;}
    if(elapsed>=DURATION){finalRow(r);return;}
    r.el.dataset.active='true';
    const phase=elapsed<360?'input':elapsed<750?'propose':elapsed<1320?'evaluate':'output';
    if(r.el.dataset.phase!==phase)r.el.dataset.phase=phase;
    const incoming=clamp((elapsed-730)/570), incomingOpacity=elapsed>=730&&elapsed<1300?Math.sin(Math.PI*incoming):0;
    bead(r,0,incoming,incomingOpacity*(.25+.75*(1-r.lambda)));
    bead(r,1,incoming,incomingOpacity*(.25+.75*r.lambda));
    const outgoing=clamp((elapsed-1290)/420), outgoingOpacity=elapsed>=1290&&elapsed<1710?Math.sin(Math.PI*outgoing):0;
    bead(r,2,outgoing,outgoingOpacity);
    // Reveal only the already computed final distribution after evidence evaluation.
    // The opacity / particle animation describes the causal order, not a changing pre-batch state.
    if(elapsed>=1320)showPrediction(r,r.path(r.lambda),true);
  }
  function play(){
    if(running || reduced.matches || document.hidden)return;
    running=true;root.dataset.playing='true';let start=null;
    function tick(now){
      if(start===null)start=now;
      const t=now-start;
      root.dataset.context=t<650?'history':t<CONTEXT?'current':'predict';
      rows.forEach((r,i)=>animateRow(r,t-CONTEXT-i*STEP));
      root.querySelectorAll('[data-g4-current]').forEach((el,i)=>el.dataset.active=String(t>=CONTEXT+i*STEP&&t<CONTEXT+i*STEP+360));
      if(t<CONTEXT+STEP*(rows.length-1)+DURATION)raf=requestAnimationFrame(tick);else stop();
    }
    raf=requestAnimationFrame(tick);
  }
  stop();
  if('IntersectionObserver' in window){
    const obs=new IntersectionObserver(entries=>{
      for(const e of entries){
        if(e.target!==root)continue;
        if(e.isIntersecting&&!inView){inView=true;play();}
        else if(!e.isIntersecting&&inView){inView=false;stop();}
      }
    },{threshold:.2});obs.observe(root);
  }else play();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  if(reduced.addEventListener)reduced.addEventListener('change',e=>{if(e.matches)stop();});
})();
