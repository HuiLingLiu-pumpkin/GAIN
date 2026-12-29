(() => {
 'use strict';
 const nav=document.querySelector('nav');
 const offset=()=>{if(nav)document.documentElement.style.setProperty('--nav-offset',`${Math.ceil(nav.getBoundingClientRect().height)+12}px`);};
 offset();window.addEventListener('resize',offset);
 if(nav && 'ResizeObserver' in window)new ResizeObserver(offset).observe(nav);
 const button=document.getElementById('copy-bibtex'),code=document.getElementById('bibtex-code'),status=document.getElementById('bibtex-status');
 if(!button||!code)return;
 button.addEventListener('click',async()=>{const value=code.textContent.trim();try{if(navigator.clipboard && window.isSecureContext){await navigator.clipboard.writeText(value);}else{const field=document.createElement('textarea');field.value=value;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw new Error('Copy not available');}button.textContent='Copied!';status.textContent='Citation copied.';setTimeout(()=>{button.textContent='Copy BibTeX';status.textContent='';},1800);}catch(err){const r=document.createRange();r.selectNodeContents(code);const s=window.getSelection();s.removeAllRanges();s.addRange(r);status.textContent='Citation selected. Press Ctrl+C or Cmd+C to copy.';}});
})();
