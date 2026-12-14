/* Grosse barre de défilement tactile, à droite de l'écran (écran seulement).
 * Affichée quand la marge à droite des cartes le permet et que la page est longue. On fait glisser le
 * curseur au doigt pour aller vite ; un appui sur la piste y saute. Pendant le glissement, une bulle
 * donne le chapitre atteint ; des repères marquent le début de chaque chapitre.
 * Quand « Cases vides » est activé, des repères orange marquent les cases à remplir : un appui dessus y mène.
 */
(function(){
  const MARGE_MIN=22;      // place minimale (px) à droite des cartes pour afficher la barre
  const LARGEUR_MAX=30;    // largeur maximale de la barre
  const POUCE_MIN=64;      // hauteur minimale du curseur (cible tactile confortable)
  let rail,piste,pouce,bulle,reperes,vides,glisse=null,raf=0,dernierChap='',cibles=[];

  const doc=()=>document.documentElement;
  const maxDefil=()=>Math.max(0,doc().scrollHeight-innerHeight);
  const carteVisible=()=>[...document.querySelectorAll('.card')].find(c=>c.offsetParent&&c.getBoundingClientRect().width>200);

  function creer(){
    rail=document.createElement('div');rail.className='guide railDefil';rail.setAttribute('aria-hidden','true');
    rail.innerHTML='<div class="rdPiste"><div class="rdReperes"></div></div><div class="rdPouce"><span class="rdPrise"></span></div><div class="rdVides"></div><div class="rdBulle"></div>';
    document.body.appendChild(rail);
    piste=rail.querySelector('.rdPiste');pouce=rail.querySelector('.rdPouce');bulle=rail.querySelector('.rdBulle');reperes=rail.querySelector('.rdReperes');vides=rail.querySelector('.rdVides');
    rail.addEventListener('pointerdown',debut);
  }

  function geometrie(){
    const sc=document.getElementById('stationCollante');
    const haut=Math.max(document.querySelector('.top')?.getBoundingClientRect().bottom||0,sc&&sc.classList.contains('vu')?sc.getBoundingClientRect().bottom:0)+8;
    const bar=document.getElementById('bar');
    const bas=(bar&&bar.offsetParent&&getComputedStyle(bar).display!=='none'?bar.offsetHeight:0)+10;
    return {haut,bas,hPiste:Math.max(0,innerHeight-haut-bas)};
  }

  function chapitreCourant(){
    const ref=(document.querySelector('.top')?.getBoundingClientRect().bottom||0)+innerHeight*0.25;
    let nom='';
    document.querySelectorAll('.card>h2').forEach(h=>{if(h.offsetParent&&h.getBoundingClientRect().top<=ref)nom=h.textContent.replace(/\s+/g,' ').trim()});
    return nom;
  }

  function majReperes(g){
    const m=maxDefil();if(!m){reperes.innerHTML='';return}
    const H=doc().scrollHeight,html=[];
    document.querySelectorAll('.card>h2').forEach(h=>{if(!h.offsetParent)return;
      const y=h.getBoundingClientRect().top+scrollY;html.push('<i style="top:'+(Math.min(1,y/H)*100).toFixed(2)+'%"></i>')});
    const s=html.join('');if(reperes._s!==s){reperes._s=s;reperes.innerHTML=s}
    majVides(g,H);
  }

  // Cases à remplir (classe « aRemplir », posée par fiche-guidage.js) : un repère orange par case,
  // les repères trop proches sur la piste sont regroupés (le premier de la pile est la destination)
  function majVides(g,H){
    cibles=[];
    if(document.body.classList.contains('voirVides')){
      const els=[...document.querySelectorAll('.aRemplir')].filter(e=>!e.parentElement.closest('.aRemplir')&&e.getClientRects().length);
      els.map(e=>{const r=e.getBoundingClientRect();return {el:e,y:(r.top+scrollY+r.height/2)/H}}).sort((a,b)=>a.y-b.y)
        .forEach(c=>{const px=Math.min(1,c.y)*g.hPiste,d=cibles[cibles.length-1];if(d&&px-d.px<14){d.n++;return}cibles.push({el:c.el,px,n:1})});
    }
    const s=cibles.map(c=>'<b style="top:'+c.px.toFixed(1)+'px"'+(c.n>1?' class="plusieurs"':'')+'></b>').join('');
    if(vides._s!==s){vides._s=s;vides.innerHTML=s}
  }
  // Repère le plus proche du doigt (zone d’appui : ±14 px)
  function videSous(e){
    const y=e.clientY-rail.getBoundingClientRect().top;let best=null;
    cibles.forEach(c=>{const d=Math.abs(c.px-y);if(d<=14&&(!best||d<best.d))best={d,c}});
    return best&&best.c;
  }
  function allerVide(c){
    const el=c.el;if(!el.isConnected)return;
    el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
    el.classList.remove('cibleGuide');void el.offsetWidth;el.classList.add('cibleGuide');
    setTimeout(()=>el.classList.remove('cibleGuide'),1600);
    if(navigator.vibrate)try{navigator.vibrate(8)}catch(_){}
  }

  function maj(){
    raf=0;if(!rail)return;
    const carte=carteVisible(),m=maxDefil();
    const place=carte?innerWidth-carte.getBoundingClientRect().right:0;
    const montrer=!!carte&&place>=MARGE_MIN&&m>innerHeight*0.6;
    rail.classList.toggle('vu',montrer);
    if(!montrer){doc().style.setProperty('--rail-place','0px');return}
    const g=geometrie(),l=Math.min(LARGEUR_MAX,Math.floor(place-8));
    rail.style.top=g.haut+'px';rail.style.height=g.hPiste+'px';rail.style.width=l+'px';rail.style.right=Math.max(3,Math.floor((place-l)/2))+'px';
    doc().style.setProperty('--rail-place',(l+Math.max(3,Math.floor((place-l)/2))+4)+'px');
    const hp=Math.max(POUCE_MIN,Math.min(g.hPiste,g.hPiste*innerHeight/doc().scrollHeight));
    const y=m?(scrollY/m)*(g.hPiste-hp):0;
    pouce.style.height=hp+'px';pouce.style.transform='translateY('+y+'px)';
    rail._hp=hp;rail._hPiste=g.hPiste;
    majReperes(g);
    if(glisse){const c=chapitreCourant();if(c!==dernierChap){dernierChap=c;bulle.textContent=c}
      bulle.style.transform='translateY('+(y+hp/2)+'px)';bulle.classList.toggle('vide',!c)}
  }
  const planifier=()=>{if(!raf)raf=requestAnimationFrame(maj)};

  function allerA(yPouce){
    const course=Math.max(1,rail._hPiste-rail._hp);
    const r=Math.min(1,Math.max(0,yPouce/course));
    window.scrollTo({top:r*maxDefil(),behavior:'instant'});
  }
  function debut(e){
    if(e.button>0)return;e.preventDefault();
    const v=videSous(e);if(v){allerVide(v);return}
    const rp=rail.getBoundingClientRect(),rq=pouce.getBoundingClientRect();
    const surPouce=e.clientY>=rq.top&&e.clientY<=rq.bottom;
    // Appui sur la piste : le curseur vient se centrer sous le doigt, puis suit le glissement
    const decal=surPouce?e.clientY-rq.top:rail._hp/2;
    glisse={decal,haut:rp.top,id:e.pointerId};
    try{rail.setPointerCapture(e.pointerId)}catch(_){}
    rail.classList.add('actif');dernierChap='';
    if(!surPouce)allerA(e.clientY-rp.top-decal);
    planifier();
    rail.addEventListener('pointermove',bouge);rail.addEventListener('pointerup',fin);rail.addEventListener('pointercancel',fin);
  }
  function bouge(e){if(!glisse||e.pointerId!==glisse.id)return;e.preventDefault();allerA(e.clientY-glisse.haut-glisse.decal)}
  function fin(e){
    if(!glisse)return;glisse=null;rail.classList.remove('actif');
    rail.removeEventListener('pointermove',bouge);rail.removeEventListener('pointerup',fin);rail.removeEventListener('pointercancel',fin);
    try{rail.releasePointerCapture(e.pointerId)}catch(_){}
  }

  function init(){
    creer();maj();
    addEventListener('scroll',planifier,{passive:true});addEventListener('resize',planifier);
    if(window.ResizeObserver)new ResizeObserver(planifier).observe(document.body);
    document.addEventListener('click',e=>{if(e.target.closest('.tab,#voirVidesBtn'))setTimeout(planifier,50)});
    setInterval(planifier,1500); // contenu qui change (chapitres affichés / masqués)
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* En-tête réduit au défilement : la classe « enteteReduit » resserre bandeau et onglets (charte-oeg.css).
 * Seuils écartés (on réduit au-delà de 220 px, on rétablit sous 40 px) et défilement compensé : la page ne
 * saute pas quand l'en-tête change de hauteur (tailles changées d'un coup, sans animation), et l'état ne bascule pas d'avant en arrière. */
(function(){
  const REDUIRE=220,RETABLIR=40;let raf=0;
  function maj(){
    raf=0;const y=window.scrollY,b=document.body,r=b.classList.contains('enteteReduit');
    if(!r&&y>REDUIRE){
      // Un élément au milieu de l'écran ne doit pas bouger : on corrige l'écart mesuré (Chrome corrige déjà
      // seul le défilement quand l'en-tête rapetisse, Safari non — une correction fixe le doublait)
      const rep=document.elementFromPoint(innerWidth/2,innerHeight/2),y0=rep?.getBoundingClientRect().top;
      b.classList.add('enteteReduit');
      if(rep&&rep.isConnected){const d=rep.getBoundingClientRect().top-y0;if(Math.abs(d)>1)window.scrollBy(0,d)}
    }
    else if(r&&y<RETABLIR)b.classList.remove('enteteReduit');
  }
  function libelles(){document.querySelectorAll('.tabs button').forEach(t=>{if(!t.title)t.title=t.textContent.trim()})}
  window.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(maj)},{passive:true});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',libelles);else libelles();
})();
