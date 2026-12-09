/* Animations de l'interface (écran seulement) : onde au point d'appui sur les boutons, onglets et choix.
 * Le reste (entrée des cartes, survol, choix validé, notifications) est en CSS dans charte-oeg.css.
 * Rien ne bouge si l'appareil demande moins d'animations (prefers-reduced-motion). */
(function(){
  const reduit=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  const CIBLES='.btn,.chip,.tabs button,.choixRapides .choix,.backupPill,.photoGroup .btn';
  document.addEventListener('pointerdown',e=>{
    if(reduit.matches||document.body.classList.contains('sans-animations')||e.button>0)return;
    const b=e.target.closest&&e.target.closest(CIBLES);if(!b||b.disabled)return;
    const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2;
    const o=document.createElement('span');o.className='onde';o.setAttribute('aria-hidden','true');
    o.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
    b.appendChild(o);setTimeout(()=>o.remove(),650);
  },{passive:true});
})();

/* Animations d'état : compteurs qui « sautent » quand ils changent, champ qui s'illumine quand il est rempli,
 * éléments qui apparaissent en douceur en entrant à l'écran pendant le défilement. */
(function(){
  const reduit=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  const rejoue=(el,cls,ms)=>{if(reduit.matches||document.body.classList.contains('sans-animations')||!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);clearTimeout(el['_t'+cls]);el['_t'+cls]=setTimeout(()=>el.classList.remove(cls),ms)};

  // Compteur d'un chapitre (« 5/7 », « Complet ») et bouton « Reste N champs »
  new MutationObserver(ms=>ms.forEach(m=>{
    if(m.type==='attributes'&&m.attributeName==='data-progres'&&m.oldValue!==m.target.getAttribute('data-progres'))rejoue(m.target,'bump',500);
    else if(m.type==='childList'){const b=m.target.closest&&m.target.closest('#resteBtn');if(b)rejoue(b,'bump',500)}
  })).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-progres'],attributeOldValue:true,childList:true});

  // Champ qui vient d'être rempli
  const vu=new WeakMap();
  const suivre=e=>{const f=e.target&&e.target.closest&&e.target.closest('.field');if(!f)return;
    setTimeout(()=>{const plein=f.classList.contains('filled');if(plein&&!vu.get(f))rejoue(f,'vientRempli',700);vu.set(f,plein)},30)};
  document.addEventListener('change',suivre,true);document.addEventListener('input',suivre,true);

  // Apparition au défilement (écran seulement : rien n'est masqué à l'impression)
  if(!('IntersectionObserver' in window))return;
  const CIBLES='#new .card>.field,#new .card>.grid2>.field,#new .card>.grid3>.field,.card>.field,.grid2>.field,.grid3>.field,.listcard,.photoGroup,.suiviParamCard,.sessionBtn';
  const suivis=new WeakSet();
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    const el=e.target;
    if(e.isIntersecting){if(el.classList.contains('attente')){el.classList.remove('attente');el.classList.add('apparu');setTimeout(()=>el.classList.remove('apparu'),700)}io.unobserve(el)}
    else if(!el.classList.contains('apparu')&&el.getClientRects().length&&e.boundingClientRect.top>innerHeight)el.classList.add('attente');
  }),{rootMargin:'0px 0px -6% 0px'});
  const scan=()=>{if(reduit.matches||document.body.classList.contains('sans-animations'))return;document.querySelectorAll(CIBLES).forEach(el=>{if(!suivis.has(el)){suivis.add(el);io.observe(el)}})};
  scan();setInterval(scan,1500);
  // Avant une impression : tout est rendu visible
  window.addEventListener('beforeprint',()=>document.querySelectorAll('.attente').forEach(el=>el.classList.remove('attente')));
})();
