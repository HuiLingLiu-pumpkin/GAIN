/* GAIN V1.6 — feature queries and dual history responses from a fixed shared state.
 * The final distributions are computed along the normalized geometric evidence path.
 * Short autoplay on entry; all final states remain visible after playback.
 */
(() => {
  'use strict';
  const root=document.getElementById('gain-story');
  if(!root || !root.classList.contains('g3-story'))return;
  const names=['Dog','Cat','Chipmunk'];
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
  // Visual connections: current features query the SAME fixed historical state.
  // Solid return = proposal, dashed return = posterior-predictive evaluator.
  // All lookup lines have equal visual weight: correction strength is encoded only at the intervention gate.
  const hub=root.querySelector('[data-g4-history]');
  const thumbs=[...root.querySelectorAll('[data-g4-current]')];
  const network=document.createElementNS('http://www.w3.org/2000/svg','svg');
  network.setAttribute('class','g5-network');network.setAttribute('aria-hidden','true');network.setAttribute('focusable','false');root.append(network);
  let links=[], resizeFrame=0;
  const num=x=>Number(x.toFixed(2));
  function rounded(points,radius=5){
    const f=p=>`${num(p[0])} ${num(p[1])}`;
    let d=`M${f(points[0])}`;
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1];
      const ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]);
      if(ab<.1||bc<.1){d+=` L${f(b)}`;continue;}
      const k=Math.min(radius,ab/2,bc/2),u=[b[0]+(a[0]-b[0])*k/ab,b[1]+(a[1]-b[1])*k/ab],v=[b[0]+(c[0]-b[0])*k/bc,b[1]+(c[1]-b[1])*k/bc];
      d+=` L${f(u)} Q${f(b)} ${f(v)}`;
    }
    return d+` L${f(points[points.length-1])}`;
  }
  const colors={query:'#77b6e2',proposal:'#af93ff',evaluator:'#8b83f3',forward:'#b5c4d8'};
  function redraw(){
    const rect=root.getBoundingClientRect(),originX=rect.left+root.clientLeft,originY=rect.top+root.clientTop;
    const b=el=>{const z=el.getBoundingClientRect();return {left:z.left-originX,top:z.top-originY,right:z.right-originX,bottom:z.bottom-originY,cx:(z.left+z.right)/2-originX,cy:(z.top+z.bottom)/2-originY};};
    const mobile=window.matchMedia('(max-width:620px)').matches;
    const hb=b(hub), first=b(rows[0].el), last=b(rows[rows.length-1].el);
    const sc=b(rows[0].el.querySelector('.g3-source')), hc=b(rows[0].el.querySelector('.g3-history'));
    const mid=(sc.right+hc.left)/2;
    const qX=mobile?first.left-12:mid-5.5, hX=mobile?first.left-5:mid+5.5;
    const qPort=mobile?[hb.left+1,hb.cy-4]:[qX,hb.bottom-1];
    const hPort=mobile?[hb.left+1,hb.cy+5]:[hX,hb.bottom-1];
    const qHead=mobile?[qPort,[qX,qPort[1]]]:[qPort];
    const hHead=mobile?[hPort,[hX,hPort[1]]]:[hPort];
    const qYlast=last.top+6.5,hYlast=mobile?b(rows[rows.length-1].el.querySelector('.g3-gate-svg')).cy:last.top+14;
    const defs=`<defs>
      ${Object.entries(colors).map(([k,c])=>`<marker id="g5-arrow-${k}" markerWidth="5" markerHeight="5" refX="4.3" refY="2.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L5 2.5 L0 5 L1.4 2.5 Z" fill="${c}"/></marker>`).join('')}
      <linearGradient id="g5-rail-query" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#d7ebf8"/><stop offset="50%" stop-color="#9eceef"/><stop offset="100%" stop-color="#7fb9e3"/></linearGradient>
      <linearGradient id="g5-rail-proposal" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#efe6ff"/><stop offset="55%" stop-color="#c7b2ff"/><stop offset="100%" stop-color="#af93ff"/></linearGradient>
      <linearGradient id="g5-rail-evaluator" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#edeaff"/><stop offset="55%" stop-color="#b0aff9"/><stop offset="100%" stop-color="#8b83f3"/></linearGradient>
      <linearGradient id="g5-flow-query" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#bce0f7"/><stop offset="55%" stop-color="#77b6e2"/><stop offset="100%" stop-color="#4f9cd8"/></linearGradient>
      <linearGradient id="g5-flow-proposal" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#e8dfff"/><stop offset="55%" stop-color="#c0a8ff"/><stop offset="100%" stop-color="#af93ff"/></linearGradient>
      <linearGradient id="g5-flow-evaluator" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#e7e5ff"/><stop offset="55%" stop-color="#a2a0fb"/><stop offset="100%" stop-color="#8b83f3"/></linearGradient>
      ${['query','proposal','evaluator'].map(k=>`<filter id="g5-soft-${k}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.3"/></filter>`).join('')}
      ${['query','proposal','evaluator'].map(k=>`<filter id="g5-glow-${k}" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`).join('')}
      ${['query','proposal','evaluator'].map(k=>`<filter id="g5-orb-${k}" x="-120%" y="-120%" width="340%" height="340%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`).join('')}
    </defs>`;
    const strokeRef=kind=>kind==='forward'?colors.forward:`url(#g5-rail-${kind})`;
    const flowRef=kind=>`url(#g5-flow-${kind})`;
    const wire=(kind,pts,arrow=false,trunk=false)=>`<path class="g5-wire ${kind}${trunk?' g5-trunk':''}" d="${rounded(pts)}" stroke="${strokeRef(kind)}"${kind!=='forward'?` filter="url(#g5-soft-${kind})"`:''}${arrow?` marker-end="url(#g5-arrow-${kind})"`:''}/>`;
    let base=wire('query',[[qX,qYlast],...qHead.slice().reverse()],true,true)+wire('proposal',[...hHead,[hX,hYlast]],false,true), animated='';
    // The two hub ports are shared by every sample; the query is read-only.
    const port=(pt,fill,kind='')=>`<circle class="g5-port ${kind}" cx="${num(pt[0])}" cy="${num(pt[1])}" r="3.1" fill="${fill}"${kind?` filter="url(#g5-orb-${kind})"`:''}/>`;
    base+=port(qPort,colors.query,'query')+port(hPort,colors.proposal,'proposal');
    const past=b(root.querySelector('.g4-past'));
    const historyFeed=[[past.cx,past.bottom+1],[past.cx,hb.top-1]];
    if(hb.top-past.bottom>5)base+=wire('proposal',historyFeed,true);
    rows.forEach((r,i)=>{
      const row=b(r.el), thumb=b(r.el.querySelector('.g3-thumb')), feat=b(r.el.querySelector('.g5-feature-core'));
      const source=b(r.el.querySelector('.g3-source .g3-pred-icon')), prop=b(r.el.querySelector('.g3-history .g3-pred-icon'));
      const gate=b(r.el.querySelector('.g3-gate-svg'));
      const qY=row.top+6.5, pY=row.top+13.5, eY=row.top+6.5;
      const qBranch=[[feat.cx,feat.top-1],[feat.cx,qY],[qX,qY]];
      const pBranch=mobile?[[hX,pY],[row.right-4,pY],[row.right-4,prop.cy],[prop.right+1.5,prop.cy]]:[[hX,pY],[prop.cx,pY],[prop.cx,prop.top-1.5]];
      const eBranch=mobile?[[hX,gate.cy],[gate.left-1,gate.cy]]:[[hX,eY],[gate.cx,eY],[gate.cx,gate.top+1.5]];
      const qp=[...qBranch,...qHead.slice().reverse()];
      const pp=[...hHead,...pBranch];const ep=[...hHead,...eBranch];
      // Thin input/feature/source links: no direct source-prediction-to-history dependency.
      const f1=[[thumb.right+2,thumb.cy],[feat.left-2,feat.cy]],f2=[[feat.right+2,feat.cy],[source.left-2,source.cy]];
      if(f1[1][0]-f1[0][0]>4)base+=wire('forward',f1,true);
      if(f2[1][0]-f2[0][0]>4)base+=wire('forward',f2,true);
      base+=wire('query',qBranch,false)+wire('proposal',pBranch,true)+wire('evaluator',eBranch,true);
      base+=port([qX,qY],colors.query,'query')+port([hX,pY],colors.proposal,'proposal')+port(eBranch[0],colors.evaluator,'evaluator');
      [['query',qp],['proposal',pp],['evaluator',ep]].forEach(([kind,pts])=>{
        animated+=`<path class="g5-active-wire ${kind}" data-g5-path="${i}-${kind}" d="${rounded(pts)}" stroke="${flowRef(kind)}" filter="url(#g5-glow-${kind})"/><circle class="g5-signal ${kind}" data-g5-signal="${i}-${kind}" r="3.6" fill="${colors[kind]}" filter="url(#g5-orb-${kind})"/>`;
      });
    });
    network.setAttribute('viewBox',`0 0 ${root.clientWidth} ${root.clientHeight}`);
    network.innerHTML=defs+base+animated;
    links=rows.map((_,i)=>Object.fromEntries(['query','proposal','evaluator'].map(k=>{
      const path=network.querySelector(`[data-g5-path="${i}-${k}"]`),particle=network.querySelector(`[data-g5-signal="${i}-${k}"]`);
      return [k,{path,particle,len:path.getTotalLength()}];
    })));
  }
  function scheduleRedraw(){if(resizeFrame)cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;redraw();});}
  function signal(i,kind,progress,active){
    const link=links[i]?.[kind];if(!link)return;
    link.path.style.opacity=active?'.95':'0';
    link.particle.style.opacity=active?'1':'0';
    if(active){const pt=link.path.getPointAtLength(link.len*clamp(progress));link.particle.setAttribute('cx',num(pt.x));link.particle.setAttribute('cy',num(pt.y));}
  }
  function clearSignals(i){['query','proposal','evaluator'].forEach(kind=>signal(i,kind,0,false));}
  let raf=0, running=false, inView=false;
  const CONTEXT=850, DURATION=2000, STEP=2000;
  function finalRow(r,i){r.el.dataset.active='false';r.el.dataset.phase='done';r.beads.forEach(b=>b.style.opacity='0');clearSignals(i);showPrediction(r,r.path(r.lambda),true);}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;running=false;root.dataset.playing='false';root.dataset.context='done';hub.dataset.querying='false';thumbs.forEach(el=>el.dataset.active='false');rows.forEach(finalRow);}
  function animateRow(r,i,elapsed){
    if(elapsed<0){r.el.dataset.active='false';r.el.dataset.phase='pending';r.beads.forEach(b=>b.style.opacity='0');clearSignals(i);return;}
    if(elapsed>=DURATION){finalRow(r,i);return;}
    r.el.dataset.active='true';
    const phase=elapsed<240?'input':elapsed<660?'query':elapsed<1120?'return':elapsed<1580?'evaluate':'output';
    if(r.el.dataset.phase!==phase)r.el.dataset.phase=phase;
    // Request travels up the shared rail, then both historical responses travel down their own paths.
    signal(i,'query',(elapsed-240)/420,phase==='query');
    signal(i,'proposal',(elapsed-660)/410,elapsed>=660&&elapsed<1070);
    signal(i,'evaluator',(elapsed-710)/410,elapsed>=710&&elapsed<1120);
    const incoming=clamp((elapsed-1120)/430),incomingOpacity=elapsed>=1120&&elapsed<1550?Math.sin(Math.PI*incoming):0;
    bead(r,0,incoming,incomingOpacity*(1-r.lambda));
    bead(r,1,incoming,incomingOpacity*r.lambda);
    const outgoing=clamp((elapsed-1570)/360),outgoingOpacity=elapsed>=1570&&elapsed<1930?Math.sin(Math.PI*outgoing):0;
    bead(r,2,outgoing,outgoingOpacity);
    if(elapsed>=1580)showPrediction(r,r.path(r.lambda),true);
  }
  function play(){
    if(running || reduced.matches || document.hidden)return;
    redraw();running=true;root.dataset.playing='true';let start=null;
    function tick(now){
      if(start===null)start=now;
      const t=now-start;
      root.dataset.context=t<430?'history':t<CONTEXT?'current':'predict';
      let querying=false;
      rows.forEach((r,i)=>{const elapsed=t-CONTEXT-i*STEP;animateRow(r,i,elapsed);if(elapsed>=520&&elapsed<1120)querying=true;});
      hub.dataset.querying=String(querying);
      thumbs.forEach((el,i)=>el.dataset.active=String(t>=CONTEXT+i*STEP&&t<CONTEXT+i*STEP+DURATION));
      if(t<CONTEXT+STEP*(rows.length-1)+DURATION)raf=requestAnimationFrame(tick);else stop();
    }
    raf=requestAnimationFrame(tick);
  }
  redraw();stop();
  if('ResizeObserver' in window)new ResizeObserver(scheduleRedraw).observe(root);
  window.addEventListener('resize',scheduleRedraw);
  if(document.fonts?.ready)document.fonts.ready.then(scheduleRedraw);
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
