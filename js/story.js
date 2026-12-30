/* GAIN V2.1.1 — feature queries and dual history responses from a fixed shared state.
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
    const m=model(s,q,e), tokens=[...el.querySelectorAll('[data-token]')], track=el.querySelector('[data-gain-track]');
    const result=el.querySelector('[data-result-class]'), group=el.querySelector('.g3-tokens');
    return {el,s,q,e,...m,tokens,track,result,group};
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
  function setTrack(r,l,settled){
    const v=clamp(l);
    r.track.style.setProperty('--gain-position',`${v*100}%`);
    r.track.dataset.settled=String(settled);
    if(settled)r.track.setAttribute('aria-label',`${r.track.querySelector('.g21-support').textContent}. Optimal intervention strength ${v.toFixed(2)}, from source zero to proposal one.`);
  }
  // Visual connections: current features query the SAME fixed historical state.
  // Solid return = proposal, dashed return = posterior-predictive evaluator.
  // All lookup lines have equal visual weight: correction strength is encoded only at the intervention gate.
  const hub=root.querySelector('[data-g4-history]');
  const thumbs=[...root.querySelectorAll('[data-g4-current]')];
  const network=document.createElementNS('http://www.w3.org/2000/svg','svg');
  network.setAttribute('class','g5-network');network.setAttribute('aria-hidden','true');network.setAttribute('focusable','false');root.append(network);
  let links=[], outputLinks=[], resizeFrame=0, lastGeometry="";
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
  const colors={query:'#527fae',proposal:'#9273ce',evaluator:'#7565ba',forward:'#a3b6cb'};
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
    const qYlast=last.top+6.5,hYlast=mobile?b(rows[rows.length-1].el.querySelector('[data-gain-track]')).cy:last.top+14;
    const defs=`<defs>${Object.entries(colors).map(([k,c])=>`<marker id="g5-arrow-${k}" markerWidth="5" markerHeight="5" refX="4.3" refY="2.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L5 2.5 L0 5 L1.4 2.5 Z" fill="${c}"/></marker>`).join('')}</defs>`;
    const wire=(kind,pts,arrow=false,trunk=false)=>{
      const d=rounded(pts);
      const halo=kind==='forward'?'':`<path class="g5-rail-halo" d="${d}" stroke="${colors[kind]}"/>`;
      return halo+`<path class="g5-wire ${kind}${trunk?' g5-trunk':''}" d="${d}"${arrow?` marker-end="url(#g5-arrow-${kind})"`:''}/>`;
    };
    let base=wire('query',[[qX,qYlast],...qHead.slice().reverse()],true,true)+wire('proposal',[...hHead,[hX,hYlast]],false,true), animated='';
    // The two hub ports are shared by every sample; the query is read-only.
    const port=(pt,fill,kind='')=>`<circle class="g5-port ${kind}" cx="${num(pt[0])}" cy="${num(pt[1])}" r="3.1" fill="${fill}"/>`;
    base+=port(qPort,colors.query,'query')+port(hPort,colors.proposal,'proposal');
    const past=b(root.querySelector('.g4-past'));
    const historyFeed=[[past.cx,past.bottom+1],[past.cx,hb.top-1]];
    if(hb.top-past.bottom>5)base+=wire('proposal',historyFeed,true);
    rows.forEach((r,i)=>{
      const row=b(r.el), thumb=b(r.el.querySelector('.g3-thumb')), feat=b(r.el.querySelector('.g5-feature-core'));
      const source=b(r.el.querySelector('.g3-source .g3-pred-icon')), prop=b(r.el.querySelector('.g3-history .g3-pred-icon'));
      const gate=b(r.el.querySelector('[data-gain-track]'));
      const qY=row.top+6.5, pY=row.top+13.5, eY=row.top+6.5;
      const qBranch=[[feat.cx,feat.top-1],[feat.cx,qY],[qX,qY]];
      const pBranch=mobile?[[hX,pY],[row.right-4,pY],[row.right-4,prop.cy],[prop.right+1.5,prop.cy]]:[[hX,pY],[prop.cx,pY],[prop.cx,prop.top-1.5]];
      const eBranch=mobile?[[hX,gate.cy],[gate.left-1,gate.cy]]:[[hX,eY],[gate.cx,eY],[gate.cx,gate.top+1.5]];
      const qp=[...qBranch,...qHead.slice().reverse()];
      const pp=[...hHead,...pBranch];const ep=[...hHead,...eBranch];
      // Thin input/feature/source links: no direct source-prediction-to-history dependency.
      // A shared y-coordinate keeps both feed-forward arrows horizontal.
      // Use the feature's visual center, not the differing centers of the labelled cards.
      const flowY=feat.cy, inset=mobile?1:2;
      const f1=[[thumb.right+inset,flowY],[feat.left-inset,flowY]],f2=[[feat.right+inset,flowY],[source.left-inset,flowY]];
      if(f1[1][0]-f1[0][0]>4)base+=wire('forward',f1,true);
      if(f2[1][0]-f2[0][0]>4)base+=wire('forward',f2,true);
      base+=wire('query',qBranch,false)+wire('proposal',pBranch,true)+wire('evaluator',eBranch,true);
      const resultBox=b(r.el.querySelector('.g3-result'));
      const a=gate.right+2, z=resultBox.left-2, y=gate.cy;
      if(z-a>7){
        const ink=['#8198b5','#9b87c9','#66a998'][i];
        base+=`<path class="g21-output-arrow" style="--arrow-ink:${ink}" d="M${num(a)} ${num(y)} H${num(z-1)} m-4 -3 4 3 -4 3"/>`;
        animated+=`<circle class="g21-output-signal" data-g21-output="${i}" data-x0="${num(a)}" data-x1="${num(z-1)}" cy="${num(y)}" r="2.7" stroke="${ink}"/>`;
      }
      base+=port([qX,qY],colors.query,'query')+port([hX,pY],colors.proposal,'proposal')+port(eBranch[0],colors.evaluator,'evaluator');
      [['query',qp],['proposal',pp],['evaluator',ep]].forEach(([kind,pts])=>{
        animated+=`<path class="g5-active-wire ${kind}" data-g5-path="${i}-${kind}" d="${rounded(pts)}"/><circle class="g5-signal ${kind}" data-g5-signal="${i}-${kind}" r="3.6" fill="${colors[kind]}"/>`;
      });
    });
    const vb=`0 0 ${root.clientWidth} ${root.clientHeight}`;
    const geometry=vb+base+animated;
    if(geometry===lastGeometry)return;
    lastGeometry=geometry;
    network.setAttribute('viewBox',vb);
    network.innerHTML=defs+base+animated;
    links=rows.map((_,i)=>Object.fromEntries(['query','proposal','evaluator'].map(k=>{
      const path=network.querySelector(`[data-g5-path="${i}-${k}"]`),particle=network.querySelector(`[data-g5-signal="${i}-${k}"]`);
      return [k,{path,particle,len:path.getTotalLength()}];
    })));
    outputLinks=rows.map((_,i)=>network.querySelector(`[data-g21-output="${i}"]`));
  }
  function scheduleRedraw(){if(resizeFrame)cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;redraw();});}
  function signal(i,kind,progress,active){
    const link=links[i]?.[kind];if(!link)return;
    link.path.style.opacity=active?'.95':'0';
    link.particle.style.opacity=active?'1':'0';
    if(active){const pt=link.path.getPointAtLength(link.len*clamp(progress));link.particle.setAttribute('cx',num(pt.x));link.particle.setAttribute('cy',num(pt.y));}
  }
  function outputSignal(i,progress,active){
    const el=outputLinks[i]; if(!el)return;
    el.style.opacity=active?'1':'0';
    if(active)el.setAttribute('cx',num(Number(el.dataset.x0)+(Number(el.dataset.x1)-Number(el.dataset.x0))*clamp(progress)));
  }
  function clearSignals(i){['query','proposal','evaluator'].forEach(kind=>signal(i,kind,0,false));outputSignal(i,0,false);}
  let raf=0, running=false, inView=false;
  const CONTEXT=850, DURATION=2000, STEP=2000;
  function finalRow(r,i){r.el.dataset.active='false';r.el.dataset.phase='done';clearSignals(i);setTrack(r,r.lambda,true);showPrediction(r,r.path(r.lambda),true);}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;running=false;root.dataset.playing='false';root.dataset.context='done';hub.dataset.querying='false';thumbs.forEach(el=>el.dataset.active='false');rows.forEach(finalRow);}
  function animateRow(r,i,elapsed){
    if(elapsed<0){r.el.dataset.active='false';r.el.dataset.phase='pending';clearSignals(i);setTrack(r,0,false);return;}
    if(elapsed>=DURATION){finalRow(r,i);return;}
    r.el.dataset.active='true';
    const phase=elapsed<240?'input':elapsed<660?'query':elapsed<1120?'return':elapsed<1580?'evaluate':'output';
    if(r.el.dataset.phase!==phase)r.el.dataset.phase=phase;
    // Request travels up the shared rail, then both historical responses travel down their own paths.
    signal(i,'query',(elapsed-240)/420,phase==='query');
    signal(i,'proposal',(elapsed-660)/410,elapsed>=660&&elapsed<1070);
    signal(i,'evaluator',(elapsed-710)/410,elapsed>=710&&elapsed<1120);
    const progress=ease(clamp((elapsed-1120)/460));
    setTrack(r,r.lambda*progress,elapsed>=1580);
    outputSignal(i,(elapsed-1580)/350,elapsed>=1580&&elapsed<1930);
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
