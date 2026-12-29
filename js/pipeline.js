/* GAIN animated framework (Figure 2 / Algorithm 1).
 * A deterministic 3-class, 2-dimensional synthetic illustration; not actual model inference.
 * The source scores are produced by a fixed toy linear head. All target statistics,
 * proposals, posterior-predictive evaluators and interventions follow the manuscript's equations.
 * Each batch is predicted using the same frozen pre-batch state, then updated once.
 */
(() => {
  'use strict';
  const root = document.getElementById('pipeline-demo');
  if (!root) return;
  root.classList.remove('placeholder');
  root.classList.add('gain-pipeline');
  const K=3, D=2, k0=3, eps=1e-10, C=['#5b80bc','#ce8c49','#359b87'];
  const color={source:'#778ba8',proposal:'#c48a42',eval:'#8067c8',out:'#218a76'};
  const unit=a=>[Math.cos(a),Math.sin(a)];
  const angles=[.12,2.22,4.31], anchors=angles.map(unit);
  const zero=()=>Array(K).fill(0), matrix=()=>Array.from({length:K},()=>Array(D).fill(0));
  const sum=x=>x.reduce((a,b)=>a+b,0), dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
  const softmax=x=>{const m=Math.max(...x),w=x.map(v=>Math.exp(v-m));return w.map(v=>v/sum(w));};
  const argmax=x=>x.indexOf(Math.max(...x));
  const source=z=>softmax(anchors.map(c=>3.6*dot(z,c)));
  const domains=[
    {name:'Shift A',shift:.24,color:'#7e91cf'}, {name:'Shift A',shift:.32,color:'#7e91cf'},
    {name:'Shift B',shift:.88,color:'#c39661'}, {name:'Shift B',shift:1.12,color:'#c39661'},
    {name:'Shift C',shift:-.72,color:'#56a28f'}, {name:'Shift C',shift:-.90,color:'#56a28f'},
    {name:'Shift A',shift:.29,color:'#7e91cf'}, {name:'Shift B',shift:.92,color:'#c39661'}
  ];
  // Deterministic synthetic features. Class identifiers are only used to generate the demo;
  // the adaptation routine below receives features and source probabilities, not labels.
  const batches=domains.map((d,t)=>Array.from({length:9},(_,b)=>{
    const k=(b+t)%K;
    const jitter=[-.42,.13,.45,-.21,.31,-.1,.18,-.32,.06][b];
    return unit(angles[k]+d.shift+jitter+.12*Math.sin((t+1)*(b+2)));
  }));
  let accum={n:zero(),mass:zero(),U:matrix(),V:matrix(),Q:zero()};
  function state(a){
    const kappa=a.n.map(n=>k0+n), khat=a.mass.map(n=>k0+n);
    const m=a.U.map((u,k)=>u.map((v,j)=>(k0*anchors[k][j]+v)/kappa[k]));
    const df=a.n.map((n,k)=>n>eps?Math.max(0,n-a.Q[k]/n):0), nu=sum(df);
    const scatter=Array.from({length:D},(_,j)=>sum(a.n.map((n,k)=>n>eps?Math.max(0,a.V[k][j]-a.U[k][j]**2/n):0)));
    const variance=scatter.map(v=>Math.max(1e-6,(k0+v)/(k0+nu)));
    const pr=kappa.map((v,k)=>v/(khat[k]**2)),pi=pr.map(v=>v/sum(pr));
    return {m,kappa,khat,variance,pi,nu,n:a.n.slice()};
  }
  function predict(z,st,cold){
    const s=source(z);
    let q=s.slice(), e=s.slice();
    if(!cold){
      const d=st.m.map(m=>sum(z.map((v,j)=>(v-m[j])**2/st.variance[j])));
      const h=st.kappa.map(k=>1+1/k);
      q=softmax(d.map((v,k)=>Math.log(st.pi[k])-.5*v));
      e=softmax(d.map((v,k)=>Math.log(st.pi[k])-(D/2)*Math.log(h[k])-.5*v/h[k]));
    }
    const xi=q.map((v,k)=>Math.log(v/s[k])), G=dot(e,xi);
    const at=l=>softmax(s.map((v,k)=>Math.log(v)+l*xi[k]));
    const der=l=>G-dot(at(l),xi);
    let lambda=0;
    if(!xi.every(v=>Math.abs(v)<1e-12)){
      if(der(0)<=0)lambda=0;
      else if(der(1)>=0)lambda=1;
      else {let lo=0,hi=1;for(let j=0;j<50;j++){const m=(lo+hi)/2;if(der(m)>0)lo=m;else hi=m;}lambda=(lo+hi)/2;}
    }
    const p=at(lambda), zeta=s[argmax(p)], omega=p.map(v=>v*zeta);
    return {z,s,q,e,G,lambda,p,zeta,omega};
  }
  // Precompute snapshots only for interactive navigation. Predict the whole batch first;
  // no previous/future sample features are consulted by the predictor except via statistics.
  const history=batches.map((zs,t)=>{
    const pre=state(accum), predictions=zs.map(z=>predict(z,pre,t===0));
    const delta=zero();
    for(const a of predictions)for(let k=0;k<K;k++){
      const w=a.omega[k];delta[k]+=w;accum.n[k]+=w;accum.mass[k]+=a.p[k];accum.Q[k]+=w*w;
      for(let j=0;j<D;j++){accum.U[k][j]+=w*a.z[j];accum.V[k][j]+=w*a.z[j]*a.z[j];}
    }
    return {pre,predictions,post:state(accum),delta};
  });
  const phases=[
    {name:'01 · Source & state',title:'Freeze the pre-batch state',desc:'The frozen source head produces a prediction and feature. Only compact statistics from earlier batches are available; the current batch has not updated the state.'},
    {name:'02 · Proposal & gain',title:'History proposes',desc:'The posterior-mean geometry proposes a correction. A separate posterior-predictive evaluator marginalizes class-center uncertainty to evaluate its source-relative utility.'},
    {name:'03 · Intervention',title:'Gain decides',desc:'The concave expected log-risk reduction is maximized along the source-to-proposal evidence path. GAIN chooses a sample-specific intervention, without updating model weights.'},
    {name:'04 · State update',title:'Predict first, update once',desc:'After all samples in the batch have been predicted, source-supported soft responsibilities update the compact target statistics. Only the next batch uses the new state.'}
  ];
  let batch=2,phase=2,sample=1,timer=null;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const fmt=(x,n=2)=>Number(x).toFixed(n), signed=x=>Math.abs(x)<.0005?'0.000':`${x>0?'+':''}${fmt(x,3)}`;
  const cls=k=>`<i class="gp-class" style="background:${C[k]}"></i>${'ABC'[k]}`;
  root.innerHTML=`
    <p class="gp-intro"><strong>Follow a changing target stream, one batch at a time.</strong><br>Inspect how GAIN proposes, evaluates, intervenes and updates its retained state.</p>
    <div class="gp-stream-head"><strong>Unlabeled target stream</strong><span class="gp-muted" data-batch-summary></span></div>
    <div class="gp-stream" role="group" aria-label="Select a synthetic target batch">${domains.map((d,t)=>`<button class="gp-batch" type="button" data-batch="${t}" aria-pressed="false"><strong>Batch ${t+1}</strong><svg viewBox="0 0 84 31" aria-hidden="true">${Array.from({length:6},(_,i)=>`<rect x="${4+i*13}" y="${8+(i%2)*5}" width="10" height="12" rx="3" fill="${d.color}" opacity="${.62+i*.055}"/>`).join('')}</svg><small>${d.name}</small></button>`).join('')}</div>
    <div class="gp-time"><span>Past context</span><i></i><span>Time</span></div>
    <div class="gp-toolbar"><div class="gp-actions"><button type="button" class="gp-action primary" data-play>▶ Play</button><button type="button" class="gp-action" data-prev>← Previous</button><button type="button" class="gp-action" data-next>Next →</button><button type="button" class="gp-action" data-reset>↺ Restart</button></div><label class="gp-sample-control">Inspect sample <select data-sample aria-label="Inspect current batch sample">${Array.from({length:9},(_,i)=>`<option value="${i}">${i+1} / 9</option>`).join('')}</select></label></div>
    <div class="gp-steps" role="group" aria-label="Pipeline stages">${phases.map((p,i)=>`<button type="button" class="gp-step" data-phase="${i}">${p.name}</button>`).join('')}</div>
    <div class="gp-layout">
      <div class="gp-panel" data-panel="0"><div class="gp-panel-head"><h3>Source & retained state</h3><span class="gp-frozen">Frozen model</span></div><p class="gp-kicker">Feature and prediction from the source; pre-batch statistics from history.</p><div data-state></div></div>
      <div class="gp-panel" data-panel="1"><h3>Proposal & gain</h3><p class="gp-kicker">Separate the proposed correction from its uncertainty-aware evaluator.</p><div data-proposal></div></div>
      <div class="gp-panel" data-panel="2"><h3>Gain-guided intervention</h3><p class="gp-kicker">Find the optimal point along the continuous evidence path.</p><div data-intervention></div></div>
    </div>
    <div class="gp-update" data-panel="3"><div class="gp-update-head"><h3>Causal target-state update</h3><span class="gp-muted" data-update-status></span></div><div data-update></div></div>
    <div class="gp-phase-description" aria-live="polite"><strong data-phase-title></strong><p data-phase-desc></p></div>
    <p class="gp-note">Illustrative 2D features, 3 classes and a fixed toy source head. The adaptation quantities are computed using the paper’s equations, not actual model inference or recorded experimental data. The displayed Gaussian contours are 1-standard-deviation ellipses. Snapshots are kept only for demo navigation.</p>`;
  const get=s=>root.querySelector(s);
  function bars(title,prob,col){
    return `<div class="gp-dist"><strong style="color:${col}">${title}</strong><svg viewBox="0 0 210 76" role="img" aria-label="${title}: ${prob.map(v=>fmt(v*100,1)+' percent').join(', ')}"><line x1="8" x2="202" y1="59" y2="59" stroke="#dbe1ec"/>${prob.map((v,k)=>`<rect x="${18+67*k}" y="${59-v*42}" width="39" height="${v*42}" rx="3" fill="${col}"/><text x="${37.5+67*k}" y="${54-v*42}" fill="${col}" text-anchor="middle" font-size="10" font-weight="600">${v>0&&v<.01?fmt(v*100,1):Math.round(v*100)}%</text><text x="${37.5+67*k}" y="73" fill="#64748b" text-anchor="middle" font-size="10">Class ${'ABC'[k]}</text>`).join('')}</svg></div>`;
  }
  function plot(st,z,t){
    const x=v=>130+53*v,y=v=>90-53*v;
    return `<svg class="gp-stateplot" viewBox="0 0 260 180" role="img" aria-label="Pre-batch class-center geometry, uncertainty and current feature"><defs><clipPath id="gp-clip"><rect x="9" y="8" width="242" height="164" rx="6"/></clipPath></defs><g clip-path="url(#gp-clip)">
    ${[-1,0,1].map(v=>`<line x1="9" x2="251" y1="${y(v)}" y2="${y(v)}" stroke="#dfe5ee" stroke-width=".7"/><line x1="${x(v)}" x2="${x(v)}" y1="8" y2="172" stroke="#dfe5ee" stroke-width=".7"/>`).join('')}
    ${st.m.map((m,k)=>{const rx=53*Math.sqrt(st.variance[0]),ry=53*Math.sqrt(st.variance[1]),h=Math.sqrt(1+1/st.kappa[k]);return `<ellipse cx="${x(m[0])}" cy="${y(m[1])}" rx="${rx*h}" ry="${ry*h}" stroke="${C[k]}" fill="none" stroke-dasharray="4 3" stroke-width="1.5" opacity=".7"/><ellipse cx="${x(m[0])}" cy="${y(m[1])}" rx="${rx}" ry="${ry}" fill="${C[k]}" fill-opacity=".09" stroke="${C[k]}" stroke-width="1.3"/><path d="M${x(anchors[k][0])-3} ${y(anchors[k][1])-3}l6 6m-6 0l6 -6" fill="none" stroke="${C[k]}" stroke-width="1.2"/><circle cx="${x(m[0])}" cy="${y(m[1])}" r="3.8" fill="${C[k]}" stroke="white" stroke-width="1"/><text x="${x(m[0])+7}" y="${y(m[1])-6}" font-size="10" font-weight="600" fill="${C[k]}">${'ABC'[k]}</text>`}).join('')}
    <circle class="gp-active-dot" cx="${x(z[0])}" cy="${y(z[1])}" r="8" fill="none" stroke="#182238" stroke-opacity=".65"/><circle cx="${x(z[0])}" cy="${y(z[1])}" r="4.8" fill="#182238" stroke="white" stroke-width="1.3"/>
    </g><text x="13" y="17" font-size="9" fill="#64748b">State before batch ${t+1}</text><text x="248" y="166" font-size="9" text-anchor="end" fill="#64748b">Feature space (2D)</text></svg>`;
  }
  function stateBox(st,title){return `<div class="gp-state-box"><strong>${title}</strong>${st.kappa.map((v,k)=>`<div class="gp-stat"><span>${cls(k)} · κ</span><b>${fmt(v)} <span style="font-weight:400;color:#64748b">· π ${Math.round(st.pi[k]*100)}%</span></b></div>`).join('')}<div class="gp-stat"><span>Shared diag Σ</span><b>${st.variance.map(v=>fmt(v,3)).join(' / ')}</b></div></div>`;}
  function render(){
    const h=history[batch], a=h.predictions[sample];
    root.querySelectorAll('[data-batch]').forEach((el,i)=>{el.dataset.status=i<batch?'past':i===batch?'current':'future';el.setAttribute('aria-pressed',i===batch);});
    get('[data-batch-summary]').textContent=`Batch ${batch+1} of ${batches.length} · ${domains[batch].name} · 9 samples`;
    get('[data-sample]').value=String(sample);
    root.querySelectorAll('[data-phase]').forEach((el,i)=>{el.dataset.status=i<phase?'done':i===phase?'active':'pending';if(i===phase)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    root.querySelectorAll('[data-panel]').forEach((el,i)=>el.dataset.active=i===phase);
    get('[data-prev]').disabled=batch===0&&phase===0;
    get('[data-next]').disabled=batch===history.length-1&&phase===3;
    get('[data-play]').textContent=timer?'Ⅱ Pause':batch===history.length-1&&phase===3?'▶ Replay':'▶ Play';
    get('[data-state]').innerHTML=plot(h.pre,a.z,batch)+`<div class="gp-plot-legend"><span><i class="gp-legend-line"></i>Proposal</span><span><i class="gp-legend-line dashed"></i>Predictive</span><span>● Current feature</span><span>× Source anchor</span></div>`+bars('Source prediction s',a.s,color.source);
    get('[data-proposal]').innerHTML=phase>=1?`<div class="gp-reveal">${bars('Target proposal q̂',a.q,color.proposal)}${bars('Predictive evaluator q̄',a.e,color.eval)}<div class="gp-gain"><span>Full-correction gain Gᵖᵖ</span><strong>${signed(a.G)}</strong></div><div class="gp-equation">${batch===0?'Cold start: q̂ = q̄ = s':'Gᵖᵖ = Σₖ q̄ₖ log(q̂ₖ / sₖ)'}</div></div>`:`<div class="gp-await">Next: construct the proposal and its evaluator using the retained state.</div>`;
    get('[data-intervention]').innerHTML=phase>=2?`<div class="gp-reveal"><div class="gp-path-metric"><span>Optimal intervention λ*</span><strong>${fmt(a.lambda)}</strong></div><div class="gp-track" style="--gp-lambda:${a.lambda*100}%"></div><div class="gp-track-labels"><span>0 · Source</span><span>1 · Proposal</span></div><div class="gp-outcome">${a.lambda===0?'Source retention':a.lambda===1?'Full correction':'Partial intervention'}</div>${bars('Final prediction p*',a.p,color.out)}<div class="gp-equation">p* ∝ s<sup>1−λ*</sup> q̂<sup>λ*</sup></div><div class="gp-stat"><span>Predicted class</span><b>${cls(argmax(a.p))}</b></div></div>`:`<div class="gp-await">Next: maximize expected gain along the evidence path.</div>`;
    get('[data-update-status]').textContent=phase===3?'Updated once · carried forward':'State frozen during prediction';
    get('[data-update]').innerHTML=`<div class="gp-state-row">${stateBox(h.pre,`Before · S<sub>${batch}</sub>`)}<div class="gp-state-box"><strong>${phase>=2?'Selected sample’s update weight':'Batch-causal update'}</strong>${phase>=2?`<div class="gp-stat"><span>Source support ζ</span><b>${fmt(a.zeta,3)}</b></div><div class="gp-stat"><span>ω = ζ · p*</span><b>${a.omega.map(v=>fmt(v,3)).join(' / ')}</b></div><div class="gp-stat"><span>Batch Δn (${phase===3?'committed':'pending'})</span><b>${phase===3?h.delta.map(v=>fmt(v)).join(' / '):'—'}</b></div>`:'<div class="gp-muted">All 9 predictions are made from the same pre-batch state. The update is deferred.</div>'}</div>${phase===3?stateBox(h.post,`After · S<sub>${batch+1}</sub>`):'<div class="gp-state-box"><strong>After · next state</strong><div class="gp-muted">Not updated yet. The state changes only after all current-batch predictions are complete.</div></div>'}</div><div class="gp-feedback">${phase===3?(batch===history.length-1?'Stream complete. The final retained state is ready for future batches.':`Updated state → batch ${batch+2} only. No current-batch feedback.`):'Predict first. Update once. Carry the state forward.'}</div>`;
    get('[data-phase-title]').textContent=phases[phase].title;
    get('[data-phase-desc]').textContent=batch===0&&phase===1?'No target history is available at cold start: both proposal and evaluator equal the source prediction.':phases[phase].desc;
  }
  function stop(){if(timer!==null){clearInterval(timer);timer=null;}get('[data-play]').textContent=batch===history.length-1&&phase===3?'▶ Replay':'▶ Play';}
  function advance(){if(phase<3)phase++;else if(batch<history.length-1){batch++;phase=0;}else{stop();return;}render();if(batch===history.length-1&&phase===3)stop();}
  function retreat(){if(phase>0)phase--;else if(batch>0){batch--;phase=3;}render();}
  get('[data-play]').addEventListener('click',()=>{if(timer!==null){stop();return;}if(batch===history.length-1&&phase===3){batch=0;phase=0;sample=0;}timer=setInterval(advance,reduced.matches?2400:1900);render();});
  get('[data-prev]').addEventListener('click',()=>{stop();retreat();});
  get('[data-next]').addEventListener('click',()=>{stop();advance();});
  get('[data-reset]').addEventListener('click',()=>{stop();batch=0;phase=0;sample=0;render();});
  get('[data-sample]').addEventListener('change',e=>{stop();sample=Number(e.target.value);render();});
  root.querySelectorAll('[data-batch]').forEach(el=>el.addEventListener('click',()=>{stop();batch=Number(el.dataset.batch);phase=0;render();}));
  root.querySelectorAll('[data-phase]').forEach(el=>el.addEventListener('click',()=>{stop();phase=Number(el.dataset.phase);render();}));
  // Pause when the page is hidden to avoid unnoticed state changes in the demo.
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  render();
})();
