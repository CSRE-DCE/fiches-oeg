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

/* Gouttes scintillantes : une partie des gouttes du motif de fond, choisies au hasard, s'allument et s'éteignent
 * sur place (aucun déplacement), chacune dans une couleur de la charte ; à chaque scintillement, une autre goutte
 * du motif est tirée au hasard. Elles occupent exactement la
 * place des gouttes du motif (img/fond-gouttes.svg, tuile 104 × 140 affichée à 52 × 70 px depuis le coin de l'écran).
 * Écran seulement. */
(function(){
  const COULEURS=['#003D7A','#00AC9F','#AFDDF0','#60BDB2','#00B0EA','#A1BF1A']; // les six couleurs de la charte
  const PART=0.09;   // part des gouttes du motif qui scintillent
  const NS='http://www.w3.org/2000/svg';
  const tirer=n=>Math.floor(Math.random()*n);
  let g=null,taille='';
  function remplir(){
    const cols=Math.ceil(innerWidth/26)+1,rangs=Math.ceil(innerHeight/35)+1,cle=cols+'x'+rangs;
    if(!g||cle===taille)return;taille=cle;
    const cases=[];for(let r=0;r<rangs;r++)for(let c=0;c<cols;c++)cases.push([r,c]);
    for(let i=cases.length-1;i>0;i--){const j=tirer(i+1);[cases[i],cases[j]]=[cases[j],cases[i]]}
    const n=Math.round(cases.length*PART),frag=document.createDocumentFragment();
    const pris=new Set();
    // Pose la goutte sur une case du motif libre, dans une couleur tirée au hasard
    const poser=(u,r,c)=>{if(u._k)pris.delete(u._k);u._k=r+'-'+c;pris.add(u._k);
      u.setAttribute('x',String(3+52*c+(r%2?26:0)));u.setAttribute('y',String(70*r));u.setAttribute('fill',COULEURS[tirer(COULEURS.length)])};
    const ailleurs=u=>{let r,c,k=0;do{r=tirer(rangs);c=tirer(cols);k++}while(pris.has(r+'-'+c)&&k<30);poser(u,r,c)};
    cases.slice(0,n).forEach(([r,c])=>{
      const u=document.createElementNS(NS,'use');u.setAttribute('href','#gVive');u.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href','#gVive');
      u.setAttribute('class','gVive');poser(u,r,c);
      const duree=1.2+Math.random()*1.8;u.style.animationDuration=duree.toFixed(1)+'s';u.style.animationDelay=(-Math.random()*duree).toFixed(1)+'s';
      // Fin d'un scintillement (goutte éteinte) : le suivant a lieu sur une autre goutte du motif, tirée au hasard
      u.addEventListener('animationiteration',()=>ailleurs(u));
      frag.appendChild(u);
    });
    g.replaceChildren(frag);
  }
  async function init(){
    let d='',tr='';
    try{const t=await (await fetch('img/fond-gouttes.svg')).text();const m=t.match(/<path id="g"[^>]*>/);if(m){d=(m[0].match(/ d="([^"]+)"/)||[])[1]||'';tr=(m[0].match(/transform="([^"]+)"/)||[])[1]||''}}catch(e){}
    if(!d)return;
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','gouttesVives');svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<defs><path id="gVive" transform="'+tr+'" d="'+d+'"/></defs><g transform="scale(.5)"></g>';
    document.body.prepend(svg);g=svg.querySelector('g');remplir();
    let t=0;addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(remplir,300)});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
