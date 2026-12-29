/* GAIN — synthetic intervention demo based on Eqs. 11–14, Appendix D.
   No model inference or real test samples; the three distributions are illustrative. */
(() => {
  'use strict';
  const root = document.getElementById('teaser-demo');
  if (!root) return;
  root.classList.remove('placeholder');
  root.classList.add('gain-teaser');
  const s = [.65, .25, .10], q = [.25, .65, .10];
  const cases = [
    { label: 'Reject', subtitle: 'Unsupported correction', e: [.75,.15,.10], title: 'Source retention', text: 'The posterior-predictive evaluator does not support even a small move toward the proposed correction. GAIN retains the source prediction.' },
    { label: 'Partial', subtitle: 'Partially supported correction', e: [.45,.45,.10], title: 'Partial intervention', text: 'The evaluator supports a point between source retention and full correction. GAIN chooses the optimum along the continuous evidence path.' },
    { label: 'Full', subtitle: 'Well-supported correction', e: [.15,.75,.10], title: 'Full correction', text: 'The evaluator supports the proposed correction strongly enough that the optimum lies at the target endpoint. GAIN adopts the full proposal.' }
  ];
  const colors = ['#778ba8','#c48a42','#8067c8','#218a76'];
  const labels = ['Class A','Class B','Class C'];
  const xi = q.map((v,i)=>Math.log(v/s[i]));
  let current = 1, lambda = 0, optimum = 0, G = 0, raf = 0;
  const dot = (a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
  const Z = l=>s.reduce((n,v,i)=>n+v*Math.exp(l*xi[i]),0);
  const p = l=>s.map((v,i)=>v*Math.exp(l*xi[i])/Z(l));
  const J = l=>l*G-Math.log(Z(l));
  const dJ = l=>G-dot(p(l),xi);
  function solve(){
    if (xi.every(v=>Math.abs(v)<1e-12)) return 0;
    if (dJ(0)<=0) return 0;
    if (dJ(1)>=0) return 1;
    let lo=0, hi=1;
    for(let i=0;i<50;i++) {const mid=(lo+hi)/2; if(dJ(mid)>0)lo=mid;else hi=mid;}
    return (lo+hi)/2;
  }
  function signed(v){ return Math.abs(v)<.0005?'0.000':`${v>0?'+':''}${v.toFixed(3)}`; }
  root.innerHTML = `
    <p class="gt-intro"><strong>Same source. Same proposed correction. Different evidence.</strong><br>Choose a scenario to see how GAIN decides whether and how strongly to intervene.</p>
    <div class="gt-cases" role="group" aria-label="Correction scenarios">${cases.map((c,i)=>`<button type="button" class="gt-case" data-case="${i}" aria-pressed="${i===current}"><strong>${['A','B','C'][i]} · ${c.label}</strong><small>${c.subtitle}</small></button>`).join('')}</div>
    <div class="gt-layout">
      <div class="gt-panel">
        <h3 class="gt-heading">Prediction distributions</h3>
        <p class="gt-small">Source and proposal stay fixed; the evaluator changes.</p>
        <div class="gt-distributions">${[['Source prediction','s'],['Target proposal','q̂'],['Predictive evaluator','q̄'],['Path prediction','p(λ)']].map(([name,symbol],i)=>`<div class="gt-dist"><div class="gt-dist-title" style="color:${colors[i]}">${name} <i>${symbol}</i></div><svg data-dist="${i}" viewBox="0 0 180 112" role="img" aria-label="${name}"><path d="M9 88 H171" stroke="#dbe1ec"/>${labels.map((label,k)=>`<rect class="gt-bar" data-bar="${k}" x="${18+56*k}" y="88" width="32" height="0" rx="4" fill="${colors[i]}"/><text data-value="${k}" x="${34+56*k}" y="80" font-size="11" font-weight="600" text-anchor="middle" fill="${colors[i]}"></text><text x="${34+56*k}" y="102" font-size="10" text-anchor="middle" fill="#64748b">${label}</text>`).join('')}</svg></div>`).join('')}</div>
        <div class="gt-legend"><span>Illustrative three-class distributions</span><span>Probability (%)</span></div>
      </div>
      <div class="gt-panel">
        <h3 class="gt-heading">Gain-guided intervention</h3>
        <p class="gt-small">Maximize expected log-risk reduction along the path.</p>
        <div class="gt-metrics"><div class="gt-metric"><span>Full-correction gain Gᵖᵖ</span><strong data-gain>0.000</strong></div><div class="gt-metric"><span>Optimal intervention λ*</span><strong data-optimum>0.00</strong></div></div>
        <svg class="gt-chart" viewBox="0 0 360 176" role="img" aria-label="Evidence-path objective"></svg>
        <div class="gt-controls"><label class="gt-control-label"><span>Explore intervention λ</span><span data-lambda>0.00</span></label><input class="gt-range" type="range" min="0" max="1" step="0.001" value="0" aria-label="Intervention strength lambda"><div class="gt-endpoints"><span>0 · Source</span><span>1 · Full proposal</span></div>
        <div class="gt-actions"><button type="button" class="gt-action primary" data-apply>Apply optimal λ*</button><button type="button" class="gt-action" data-play>▶ Play to optimum</button></div></div>
      </div>
    </div>
    <div class="gt-explanation" aria-live="polite"><strong data-case-title></strong><p data-case-text></p></div>
    <p class="gt-formula">J(λ) = λG<sup>pp</sup> − log Z(λ), &nbsp; λ* = arg max<sub>λ∈[0,1]</sub> J(λ)</p>
    <p class="gt-note">Synthetic probabilities for illustration. The gain curve and optimum are computed from the paper's objective; this is not model inference or recorded experimental data.</p>`;
  const get = sel=>root.querySelector(sel);
  const svg = get('.gt-chart');
  const X=l=>41+291*l, Y=v=>17+118*(.65-v)/1.30;
  function drawChart(){
    const points=Array.from({length:101},(_,i)=>`${X(i/100).toFixed(2)} ${Y(J(i/100)).toFixed(2)}`).join(' L');
    svg.innerHTML=`<title>Expected gain J(lambda), maximum at lambda ${optimum.toFixed(2)}</title>
    ${[-.6,-.3,0,.3,.6].map(v=>`<line x1="41" x2="332" y1="${Y(v)}" y2="${Y(v)}" stroke="#dce1ec" ${v===0?'stroke-dasharray="4 3"':''}/><text x="35" y="${Y(v)+3}" text-anchor="end" font-size="10" fill="#64748b">${v.toFixed(1)}</text>`).join('')}
    <text x="7" y="11" fill="#64748b" font-size="10">J(λ)</text>
    <path d="M41 17 V135 H332" fill="none" stroke="#cbd3e1"/>
    ${[0,.25,.5,.75,1].map(l=>`<text x="${X(l)}" y="149" text-anchor="middle" font-size="10" fill="#64748b">${l}</text>`).join('')}
    <text x="186" y="164" text-anchor="middle" font-size="10" fill="#64748b">Intervention strength λ</text>
    <path d="M${points}" fill="none" stroke="#8067c8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="${X(optimum)}" x2="${X(optimum)}" y1="${Y(J(optimum))}" y2="135" stroke="#8067c8" stroke-dasharray="4 3"/>
    <circle cx="${X(optimum)}" cy="${Y(J(optimum))}" r="4.5" fill="#8067c8"/>
    <circle data-marker cx="${X(lambda)}" cy="${Y(J(lambda))}" r="7" fill="white" fill-opacity=".18" stroke="#218a76" stroke-width="2.3"/>`;
  }
  function drawDist(i, values){
    const chart=get(`[data-dist="${i}"]`);
    chart.setAttribute('aria-label', `${['Source prediction','Target proposal','Predictive evaluator','Path prediction'][i]}: ${values.map((v,k)=>`${labels[k]} ${(v*100).toFixed(1)} percent`).join(', ')}`);
    values.forEach((v,k)=>{
      const h=v*86, bar=chart.querySelector(`[data-bar="${k}"]`), text=chart.querySelector(`[data-value="${k}"]`);
      bar.setAttribute('y',88-h);bar.setAttribute('height',h);
      text.setAttribute('y',83-h);text.textContent=`${Math.round(v*100)}%`;
    });
  }
  const slider=get('.gt-range');
  function setLambda(l){
    lambda=Math.min(1,Math.max(0,l));
    slider.value=String(lambda);get('[data-lambda]').textContent=lambda.toFixed(2);
    drawDist(3,p(lambda));
    const marker=get('[data-marker]');
    if(marker){marker.setAttribute('cx',X(lambda));marker.setAttribute('cy',Y(J(lambda)));}
  }
  function stop(){ if(raf)cancelAnimationFrame(raf);raf=0; get('[data-play]').textContent='▶ Play to optimum'; }
  function select(i){
    stop();current=i;G=dot(cases[i].e,xi);optimum=solve();
    root.querySelectorAll('[data-case]').forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.case===i)));
    get('[data-gain]').textContent=signed(G);get('[data-optimum]').textContent=optimum.toFixed(2);
    get('[data-case-title]').textContent=cases[i].title;get('[data-case-text]').textContent=cases[i].text;
    drawDist(0,s);drawDist(1,q);drawDist(2,cases[i].e);drawChart();setLambda(optimum);
  }
  root.querySelectorAll('[data-case]').forEach(btn=>btn.addEventListener('click',()=>select(+btn.dataset.case)));
  slider.addEventListener('input',()=>{stop();setLambda(Number(slider.value));});
  get('[data-apply]').addEventListener('click',()=>{stop();setLambda(optimum);});
  get('[data-play]').addEventListener('click',()=>{
    if(raf){stop();return;}
    if(optimum===0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches){setLambda(optimum);return;}
    setLambda(0);get('[data-play]').textContent='Ⅱ Pause';const start=performance.now();
    const tick=now=>{const t=Math.min(1,(now-start)/1400);setLambda(t*optimum);if(t<1)raf=requestAnimationFrame(tick);else stop();};
    raf=requestAnimationFrame(tick);
  });
  select(current);
})();
