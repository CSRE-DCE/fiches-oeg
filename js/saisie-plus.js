/* Aides à la saisie sur le terrain (écran seulement — rien de tout cela n'est imprimé) :
 *   1. pavé numérique intégré pour les mesures in situ (écran tactile) ;
 *   2. fiche « étape par étape » : un chapitre à la fois, barre de progression, glissement du doigt ;
 *   3. écran de fin de fiche : récapitulatif après l'enregistrement ;
 *   4. tournée du jour : stations prévues aujourd'hui et leur avancement, en accueil de la saisie.
 * Les deux premiers se règlent dans l'onglet Réglages (js/reglages.js). Styles : fiche-guidage.css.
 */
(function(){
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ic=n=>typeof icone==='function'?icone(n):'';
  const st=()=>(typeof state!=='undefined'?state:{});
  const shown=el=>!!el&&el.getClientRects().length>0;
  const reglage=k=>typeof window.oegReglage==='function'?window.oegReglage(k):undefined;
  const tactile=()=>matchMedia('(pointer: coarse)').matches;
  const doux=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =====================================================================
     1. Pavé numérique
     ===================================================================== */
  const CIBLES='#insituCard input[type=number]:not([readonly])';
  let pave=null,champ=null,tampon='';
  const paveActif=()=>tactile()&&reglage('paveNumerique')!==false;

  // Le clavier de la tablette ne s'ouvre pas sur les mesures (inputmode="none") tant que le pavé est actif
  function preparerChamps(){
    const actif=paveActif();
    document.querySelectorAll(CIBLES).forEach(e=>{
      if(actif&&!e.dataset.pave){e.dataset.pave=e.getAttribute('inputmode')||'';e.setAttribute('inputmode','none')}
      else if(!actif&&e.dataset.pave!==undefined){if(e.dataset.pave)e.setAttribute('inputmode',e.dataset.pave);else e.removeAttribute('inputmode');delete e.dataset.pave}
    });
  }
  function libelle(e){
    const tr=e.closest('tr');let nom='',couleur='';
    if(tr){const td=tr.querySelector('td');const b=td&&(td.querySelector('.nomLong')||td.querySelector('.nomEntier')||td.querySelector('b')||td.querySelector('.nomCourt'));
      nom=(b||td)?.textContent||'';if(b&&shown(b))couleur=getComputedStyle(b).color}
    nom=nom.replace(/\s+/g,' ').trim().split(/ (?=SANDRE)/)[0];
    const prof=(/_(surf|inter|fond)(?:_|$)/.exec(e.id)||[])[1];
    const m=(/_(\d)$/.exec(e.id)||[])[1];
    let detail=[prof&&({surf:'surface',inter:'intermédiaire',fond:'fond'})[prof],m&&e.id.includes('turb')&&'mesure '+m].filter(Boolean).join(' · ');
    if(!nom)nom=e.getAttribute('aria-label')||e.placeholder||'Mesure';
    const unite=tr?.querySelector('.uniteParam,.paramUnit')?.textContent.trim()||'';
    return {nom,detail,unite,couleur};
  }
  function creerPave(){
    pave=document.createElement('div');pave.className='guide paveNum';pave.setAttribute('role','dialog');pave.setAttribute('aria-label','Pavé numérique');
    const t=(k,txt,cls='')=>'<button type="button" class="pnT '+cls+'" data-k="'+k+'">'+txt+'</button>';
    pave.innerHTML='<div class="pnTete"><div class="pnQuoi"><b class="pnNom"></b><span class="pnDetail"></span></div>'+
      '<div class="pnEcran"><span class="pnVal"></span><span class="pnUnite"></span></div></div>'+
      '<div class="pnTouches">'+
      ['7','8','9'].map(k=>t(k,k)).join('')+t('del',ic('effacerCar'),'pnAux').replace('<button','<button aria-label="Effacer le dernier chiffre"')+
      ['4','5','6'].map(k=>t(k,k)).join('')+t('clear','Effacer','pnAux pnTexte')+
      ['1','2','3'].map(k=>t(k,k)).join('')+t('next','<span>Suivant</span>'+ic('suivant'),'pnSuivant')+
      t('sign','±','pnAux').replace('<button','<button aria-label="Changer le signe"')+t('0','0')+t('dot',',')+
      '</div><div class="pnPied">'+t('clavier',ic('clavier')+'<span>Clavier de la tablette</span>','pnLien')+t('ok',ic('coche')+'<span>Terminé</span>','pnLien pnOk')+'</div>';
    // Les touches ne prennent pas le focus : le champ reste actif (et visible) pendant la saisie
    pave.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault()});
    pave.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)touche(b.dataset.k)});
    document.body.appendChild(pave);
  }
  function afficher(){
    if(!pave||!champ)return;
    const l=libelle(champ);
    const n=pave.querySelector('.pnNom');n.textContent=l.nom;n.style.color=l.couleur||'';pave.querySelector('.pnDetail').textContent=l.detail;
    pave.querySelector('.pnVal').textContent=tampon===''?'—':tampon.replace('.',',');
    pave.querySelector('.pnVal').classList.toggle('vide',tampon==='');
    pave.querySelector('.pnUnite').textContent=l.unite;
    const suiv=suivant(champ);pave.querySelector('[data-k="next"] span').textContent=suiv?'Suivant':'Terminer';
  }
  function ecrire(){
    let v=tampon;if(v.endsWith('.'))v=v.slice(0,-1);if(v==='-')v='';
    if(champ.value!==v){champ.value=v;champ.dispatchEvent(new Event('input',{bubbles:true}))}
  }
  function touche(k){
    if(!champ)return;
    if(/^\d$/.test(k)){if(tampon==='0')tampon=k;else if(tampon==='-0')tampon='-'+k;else tampon+=k}
    else if(k==='dot'){if(!tampon.includes('.'))tampon=(tampon===''||tampon==='-'?tampon+'0':tampon)+'.'}
    else if(k==='sign')tampon=tampon.startsWith('-')?tampon.slice(1):'-'+tampon;
    else if(k==='del')tampon=tampon.slice(0,-1);
    else if(k==='clear')tampon='';
    else if(k==='next'){const s=suivant(champ);if(s){aller(s);return}fermer();return}
    else if(k==='ok'){fermer();return}
    else if(k==='clavier'){const e=champ;fermer();if(e.dataset.pave!==undefined){e.setAttribute('inputmode',e.dataset.pave||'decimal');e.dataset.paveLibre='1'}e.focus();return}
    if(tampon.replace(/[-.]/g,'').length>9)tampon=tampon.slice(0,-1);
    ecrire();afficher();
  }
  const cibles=()=>[...document.querySelectorAll(CIBLES)].filter(shown);
  function suivant(e){const l=cibles(),i=l.indexOf(e);return i>=0?l[i+1]||null:null}
  function placer(e){
    // Champ au-dessus du pavé, vers le tiers haut de l'écran
    const h=pave?.offsetHeight||0,r=e.getBoundingClientRect(),haut=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--haut-chrome'))||100;
    const libre=innerHeight-h;if(r.top<haut+8||r.bottom>libre-16)window.scrollBy({top:r.top-(haut+(libre-haut)*.3),behavior:doux()?'smooth':'auto'});
  }
  function aller(e){e.focus({preventScroll:true})} // ouvrir() valide la mesure quittée
  function ouvrir(e){
    if(!pave)creerPave();
    if(champ&&champ!==e)champ.dispatchEvent(new Event('change',{bubbles:true}));
    champ=e;tampon=String(e.value||'');
    document.querySelectorAll('.pnChamp').forEach(x=>x.classList.remove('pnChamp'));e.classList.add('pnChamp');
    pave.classList.add('ouvert');document.body.classList.add('paveOuvert');
    document.documentElement.style.setProperty('--haut-pave',pave.offsetHeight+'px');
    afficher();requestAnimationFrame(()=>placer(e));
  }
  function fermer(){
    if(!pave)return;
    if(champ){champ.dispatchEvent(new Event('change',{bubbles:true}));champ.classList.remove('pnChamp');const c=champ;champ=null;c.blur()}
    pave.classList.remove('ouvert');document.body.classList.remove('paveOuvert');
  }
  document.addEventListener('focusin',e=>{
    const t=e.target;
    if(t.matches?.(CIBLES)&&paveActif()&&!t.dataset.paveLibre){ouvrir(t);return}
    if(pave?.classList.contains('ouvert')&&!pave.contains(t))fermer();
  });
  document.addEventListener('focusout',e=>{if(e.target.dataset?.paveLibre){delete e.target.dataset.paveLibre;if(paveActif())e.target.setAttribute('inputmode','none')}});
  // Appui ailleurs que sur le pavé ou une mesure : on referme
  document.addEventListener('pointerdown',e=>{if(pave?.classList.contains('ouvert')&&!pave.contains(e.target)&&!e.target.matches?.(CIBLES))fermer()},true);
  // Un clavier physique branché reste utilisable : on suit la valeur tapée
  document.addEventListener('input',e=>{if(e.target===champ&&e.isTrusted){tampon=String(champ.value||'');afficher()}});
  document.addEventListener('keydown',e=>{if(!champ||!pave?.classList.contains('ouvert'))return;if(e.key==='Escape')fermer();else if(e.key==='Enter'){e.preventDefault();touche('next')}});

  /* =====================================================================
     2. Fiche étape par étape
     Les chapitres hors de l'écran ne sont pas retirés de la page (display:none) mais mis de côté, invisibles
     (fiche-guidage.css) : le décompte des cases à remplir et le contrôle avant enregistrement les voient
     toujours. La fiche imprimée est construite sans ces styles : elle reste complète.
     ===================================================================== */
  const ETAPES=['autoCard','missionCard','mediaCard','sampleCard','specificCard','siteCard','insituCard','obsCard','signCard'];
  let etape=0,cleFiche='',barre=null,nav=null;
  const modeEtapes=()=>reglage('etapeParEtape')===true;
  const ouverte=()=>!!window.ficheGuidage?.ficheOuverte?.();
  const premiere=()=>document.querySelector('#new > .card:not([id])');
  const visible=c=>!!c&&!c.classList.contains('hide')&&getComputedStyle(c).display!=='none';
  function etapes(){return [premiere(),...ETAPES.map($)].filter(visible)}
  const titre=c=>(c.querySelector(':scope > h2')?.textContent||'').replace(/^\s*\d+\s*·\s*/,'').trim();
  function etat(c){const b=(window.ficheGuidage?.bilan?.()||[]).find(x=>x.card===c);return !b||!b.total?'':b.ok===b.total?'fait':b.ok?'entame':'vide'}
  function creerBarre(){
    barre=document.createElement('div');barre.className='guide etapesBarre';barre.id='etapesBarre';
    barre.innerHTML='<div class="ebHaut"><div class="ebQuoi"><span class="ebNum"></span><span class="ebTitre"></span></div>'+
      '<button type="button" class="ebMode"></button></div><div class="ebSegments" role="tablist" aria-label="Chapitres de la fiche"></div>';
    barre.querySelector('.ebMode').onclick=()=>{const v=!modeEtapes();window.oegReglage?.('etapeParEtape',v);if(v)etape=Math.max(0,etapes().indexOf(carteCourante()));appliquerEtapes(true)};
    barre.addEventListener('click',e=>{const b=e.target.closest('.ebSeg');if(b)aller2(+b.dataset.i)});
    nav=document.createElement('div');nav.className='guide etapesNav';
    nav.innerHTML='<button type="button" class="btn ghost enPrec">'+ic('precedent')+'<span>Précédent</span></button>'+
      '<button type="button" class="btn primary enSuiv"><span class="enLib"><span>Suivant</span><small class="enApres"></small></span>'+ic('suivant')+'</button>';
    nav.querySelector('.enPrec').onclick=()=>aller2(etape-1);
    nav.querySelector('.enSuiv').onclick=()=>{const l=etapes();if(etape>=l.length-1)$('save')?.click();else aller2(etape+1)};
  }
  // Chapitre le plus visible à l'écran (pour reprendre au même endroit en passant d'un mode à l'autre)
  function carteCourante(){const h=innerHeight*.35;return etapes().find(c=>{const r=c.getBoundingClientRect();return r.top<=h&&r.bottom>h})||etapes()[0]}
  function aller2(i,sens){
    const l=etapes();if(!l.length)return;i=Math.max(0,Math.min(l.length-1,i));
    const avant=etape;etape=i;appliquerEtapes();
    const c=l[i];if(doux()){c.classList.remove('entreDroite','entreGauche');void c.offsetWidth;c.classList.add((sens??(i>=avant?1:-1))>0?'entreDroite':'entreGauche')}
    const haut=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--haut-chrome'))||100;
    const y=barre.getBoundingClientRect().top+scrollY-haut-8;if(scrollY>y)window.scrollTo({top:Math.max(0,y)});
  }
  function appliquerEtapes(force){
    if(!barre)creerBarre();
    const sur=$('new')?.classList.contains('active')&&ouverte(),actif=sur&&modeEtapes();
    const p=premiere();if(sur&&p&&barre.parentNode!==p.parentNode)p.before(barre);
    barre.hidden=!sur;
    const l=etapes(),cle=(st().station||'')+'|'+(st().editing||'');
    if(cle!==cleFiche){cleFiche=cle;etape=l.length>1?1:0} // nouvelle fiche : on commence aux informations station
    etape=Math.max(0,Math.min(l.length-1,etape));
    document.body.classList.toggle('etapes',!!actif);
    document.querySelectorAll('.ficheEtape').forEach(c=>{if(!l.includes(c))c.classList.remove('ficheEtape','etapeCourante')});
    l.forEach((c,i)=>{c.classList.add('ficheEtape');c.classList.toggle('etapeCourante',i===etape)});
    const m=barre.querySelector('.ebMode');m.innerHTML=actif?ic('pageEntiere')+'<span>Page entière</span>':ic('etapes')+'<span>Étape par étape</span>';
    m.setAttribute('aria-pressed',actif?'true':'false');
    barre.classList.toggle('actif',!!actif);
    if(!actif){nav.remove();return}
    const c=l[etape];
    barre.querySelector('.ebNum').textContent='Étape '+(etape+1)+' / '+l.length;
    barre.querySelector('.ebTitre').textContent=titre(c);
    const seg=barre.querySelector('.ebSegments');
    if(seg.children.length!==l.length)seg.innerHTML=l.map((x,i)=>'<button type="button" class="ebSeg" role="tab" data-i="'+i+'"></button>').join('');
    [...seg.children].forEach((b,i)=>{const e=etat(l[i]);b.className='ebSeg'+(i===etape?' courant':'')+(e?' '+e:'');b.title=(i+1)+' · '+titre(l[i]);b.setAttribute('aria-label',b.title+(e==='fait'?' (complet)':''));b.setAttribute('aria-selected',i===etape?'true':'false')});
    if(nav.previousElementSibling!==c)c.after(nav);
    nav.querySelector('.enPrec').disabled=etape===0;
    const der=etape>=l.length-1;
    nav.querySelector('.enLib>span').textContent=der?'Enregistrer la fiche':'Suivant';
    nav.querySelector('.enApres').textContent=der?'':titre(l[etape+1]);
    nav.querySelector('.enSuiv').classList.toggle('enFin',der);
  }
  // Glissement du doigt vers la gauche / la droite sur la fiche : chapitre suivant / précédent
  let dep=null;
  document.addEventListener('touchstart',e=>{
    if(!document.body.classList.contains('etapes')||e.touches.length!==1){dep=null;return}
    const t=e.target;if(!t.closest?.('.ficheEtape')||t.closest('canvas,input,select,textarea,.tableWrap,.insituWrap,.photoGroups,.leaflet-container,.choixRapides,[data-defile]')){dep=null;return}
    // Tableau plus large que l'écran : le glissement sert à le faire défiler
    for(let n=t;n&&n!==document.body;n=n.parentElement)if(n.scrollWidth>n.clientWidth+4&&/(auto|scroll)/.test(getComputedStyle(n).overflowX)){dep=null;return}
    dep={x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now()};
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(!dep)return;const t=e.changedTouches[0],dx=t.clientX-dep.x,dy=t.clientY-dep.y,dt=Date.now()-dep.t;dep=null;
    if(dt<700&&Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(dy))aller2(etape+(dx<0?1:-1),dx<0?1:-1);
  },{passive:true});
  // Le contrôle avant enregistrement (ou « Cases vides ») désigne une case d'un autre chapitre : on y va
  new MutationObserver(ms=>{
    if(!document.body.classList.contains('etapes'))return;
    for(const m of ms){const el=m.target,av=' '+(m.oldValue||'')+' ',neuf=k=>el.classList?.contains(k)&&!av.includes(' '+k+' ');
      if(neuf('fieldMissing')||neuf('cibleGuide')){
      const c=el.closest('.ficheEtape');const i=etapes().indexOf(c);if(i>=0&&i!==etape){aller2(i);setTimeout(()=>el.scrollIntoView({block:'center'}),60)}return}}
  }).observe(document.body,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class']});

  /* =====================================================================
     3. Écran de fin de fiche
     Les mesures sont relevées dans le formulaire juste avant l'enregistrement (il est vidé ensuite) ;
     l'écran ne s'ouvre que si la fiche a bien été enregistrée.
     ===================================================================== */
  const fr=v=>String(v).replace('.',',');
  function releverMesures(){
    const out=[];
    document.querySelectorAll('#insituCard tr[data-famille]').forEach(tr=>{
      if(!shown(tr))return;
      const td=tr.querySelector('td');const n=td&&(td.querySelector('.nomLong')||td.querySelector('.nomEntier')||td.querySelector('b')||td.querySelector('.nomCourt'));
      const nom=(n?.textContent||td?.textContent||'').replace(/\s+/g,' ').trim().split(/ (?=SANDRE)/)[0];
      const unite=tr.querySelector('.uniteParam,.paramUnit')?.textContent.trim()||'';
      const pic=tr.querySelector('.picParamBox')?.innerHTML||'';
      const couleur=n&&shown(n)?getComputedStyle(n).color:'';
      const ins=[...tr.querySelectorAll('input[type=number]:not([readonly])')].filter(i=>i.value!=='');
      if(!ins.length)return;
      const turb=ins.filter(i=>/turb/.test(i.id));
      let valeurs;
      if(turb.length&&turb.length===ins.length){
        // Turbidité : moyenne des 3 mesures (par profondeur en EL)
        const g={};turb.forEach(i=>{const k=(/_(surf|inter|fond)_/.exec(i.id)||[])[1]||'';(g[k]=g[k]||[]).push(+i.value)});
        valeurs=Object.entries(g).map(([k,l])=>({p:k,v:(l.reduce((a,b)=>a+b,0)/l.length).toFixed(2),moy:true}));
      }else valeurs=ins.map(i=>({p:(/_(surf|inter|fond)$/.exec(i.id)||[])[1]||'',v:i.value}));
      out.push({nom,unite,pic,couleur,valeurs});
    });
    return out;
  }
  const PROF={surf:'surface',inter:'interm.',fond:'fond'};
  let finEcran=null;
  function fermerFin(){if(!finEcran)return;finEcran.classList.remove('ouvert');document.body.classList.remove('finOuverte');const f=finEcran;setTimeout(()=>{if(!f.classList.contains('ouvert'))f.hidden=true},300)}
  function ecranFin(r,mesures,maj){
    if(!finEcran){
      finEcran=document.createElement('div');finEcran.className='guide finFiche';finEcran.hidden=true;
      finEcran.innerHTML='<div class="ffFond"></div><div class="ffBoite" role="dialog" aria-modal="true" aria-labelledby="ffTitre" tabindex="-1"></div>';
      finEcran.querySelector('.ffFond').onclick=fermerFin;
      finEcran.addEventListener('keydown',e=>{if(e.key==='Escape')fermerFin()});
      document.body.appendChild(finEcran);
    }
    let alertes=[];try{alertes=(qualityChecksFor(r)||[]).filter(c=>!c.ok&&c.level!=='info').map(c=>c.label||c.l).filter(Boolean)}catch(e){}
    const photos=(r.photos||[]).length,signe=!!r.signature;
    const suivante=prochaineStation(r);
    const quand=[r.date&&new Date(r.date+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}),r.heurePassage||r.heureDebut].filter(Boolean).join(' · ');
    const b=finEcran.querySelector('.ffBoite');
    b.innerHTML='<div class="ffTete"><span class="ffCoche">'+ic('coche')+'</span><div><h2 id="ffTitre">'+(maj?'Fiche mise à jour':'Fiche enregistrée')+'</h2>'+
      '<p class="ffStation">'+esc(r.station||'')+'</p><p class="ffSous">'+esc([typeof netLabel==='function'?netLabel(r.network):r.network,r.session,quand].filter(Boolean).join(' · '))+'</p></div></div>'+
      (mesures.length?'<div class="ffMesures">'+mesures.map(m=>'<div class="ffMes" style="--c:'+esc(m.couleur||'var(--oeg-bleu)')+'"><span class="ffPic">'+m.pic+'</span><span class="ffNom">'+esc(m.nom)+'</span>'+
        '<span class="ffVals">'+m.valeurs.map(v=>'<span class="ffVal"><b>'+esc(fr(v.v))+'</b>'+(v.p?'<small>'+esc(PROF[v.p]||v.p)+'</small>':'')+(v.moy&&!v.p?'<small>moyenne</small>':'')+'</span>').join('')+'</span>'+
        '<span class="ffUnite">'+esc(m.unite)+'</span></div>').join('')+'</div>':'<p class="ffVide">Aucune mesure in situ saisie.</p>')+
      '<div class="ffPuces"><span class="ffPuce'+(photos?' ok':'')+'">'+ic('photo')+photos+' photo'+(photos>1?'s':'')+'</span><span class="ffPuce'+(signe?' ok':'')+'">'+ic(signe?'coche':'alerte')+(signe?'Signée':'Non signée')+'</span></div>'+
      (alertes.length?'<div class="ffAlertes"><b>'+ic('alerte')+' À vérifier</b><ul>'+alertes.slice(0,5).map(a=>'<li>'+esc(a)+'</li>').join('')+(alertes.length>5?'<li>… et '+(alertes.length-5)+' autre(s) (onglet Qualité)</li>':'')+'</ul></div>':'')+
      '<div class="ffActions"><button type="button" class="btn primary ffSuiv">'+ic(suivante?'suivant':'nouvelle')+'<span>'+(suivante?'Station suivante : <b>'+esc(suivante.nom)+'</b>':'Fiche suivante')+'</span></button>'+
      '<div class="ffLigne"><button type="button" class="btn ghost ffImpr">'+ic('imprimer')+'<span>Imprimer / PDF</span></button><button type="button" class="btn ghost ffFerme">Fermer</button></div></div>';
    b.querySelector('.ffFerme').onclick=fermerFin;
    b.querySelector('.ffImpr').onclick=()=>{fermerFin();imprimerFiche(r.id)};
    b.querySelector('.ffSuiv').onclick=()=>{fermerFin();setTimeout(()=>ficheSuivante(r,suivante),150)};
    finEcran.hidden=false;void finEcran.offsetWidth;finEcran.classList.add('ouvert');document.body.classList.add('finOuverte');
    setTimeout(()=>b.querySelector('.ffSuiv')?.focus({preventScroll:true}),50);
  }
  // Impression d'une fiche déjà enregistrée : on la rouvre le temps de l'imprimer, puis le formulaire est revidé
  function imprimerFiche(id){
    if(typeof loadRecord!=='function')return;
    loadRecord(id);if(typeof showTab==='function')showTab('new');
    const finir=()=>{window.removeEventListener('afterprint',finir);setTimeout(()=>{if(st().editing===id&&typeof window.clearFormNoConfirm==='function')window.clearFormNoConfirm({keepDraft:true})},800)};
    setTimeout(()=>{window.addEventListener('afterprint',finir);if(window.printFiche)window.printFiche();else $('printBtn')?.click()},900);
  }
  // Même réseau et même session ; station suivante de la tournée du jour si elle existe
  function ficheSuivante(r,suivante){
    if(typeof showTab==='function')showTab('new');
    if(suivante){ouvrirStation(suivante.reseau||r.network,suivante.session||r.session,suivante.nom);return}
    if(typeof selectNetwork!=='function')return;
    selectNetwork(r.network);
    const se=$('session');if(se&&r.session&&[...se.options].some(o=>o.value===r.session)){se.value=r.session;se.dispatchEvent(new Event('change',{bubbles:true}))}
    setTimeout(()=>{const s=$('station');if(!s)return;s.scrollIntoView({block:'center',behavior:doux()?'smooth':'auto'});s.closest('.field')?.classList.add('cibleGuide');setTimeout(()=>s.closest('.field')?.classList.remove('cibleGuide'),1600)},120);
  }
  function brancherEnregistrement(){
    const save=$('save');if(!save||save._finFiche||typeof save.onclick!=='function')return;
    const orig=save.onclick;save._finFiche=true;
    save.onclick=async function(ev){
      if(typeof records==='undefined')return orig.call(this,ev);
      const avant=new Map(records.map(x=>[x.id,typeof recordStamp==='function'?recordStamp(x):x.savedAt])),maj=!!st().editing,mesures=releverMesures();
      const res=await orig.call(this,ev);
      const r=records.find(x=>!avant.has(x.id)||avant.get(x.id)!==(typeof recordStamp==='function'?recordStamp(x):x.savedAt));
      // (navigateur piloté par les tests automatiques : pas d'écran par-dessus la page, sauf demande explicite)
      if(r)setTimeout(()=>{window.saisiePlus.surFiche?.(r);if(!navigator.webdriver||window.OEG_ECRAN_FIN)ecranFin(r,mesures,maj)},120);
      return res;
    };
  }

  /* =====================================================================
     4. Tournée du jour (accueil de la saisie, tant qu'aucune station n'est ouverte)
     Liste des stations prévues aujourd'hui, dans l'ordre choisi, enregistrée sur cet appareil.
     Une station est « faite » dès qu'une fiche du jour existe pour elle (même réseau, même session).
     ===================================================================== */
  const CLE_TOURNEE='oeg_tournee';
  const auj=()=>new Date().toLocaleDateString('sv'); // AAAA-MM-JJ, heure locale
  function lireTournee(){try{const t=JSON.parse(localStorage.getItem(CLE_TOURNEE)||'null');return t&&t.date===auj()&&Array.isArray(t.stations)?t:null}catch(e){return null}}
  function ecrireTournee(t){try{if(t)localStorage.setItem(CLE_TOURNEE,JSON.stringify(t));else localStorage.removeItem(CLE_TOURNEE)}catch(e){}}
  function statut(t,nom){
    const j=auj();
    if(typeof records!=='undefined'&&records.some(x=>x.station===nom&&x.network===t.reseau&&(!t.session||x.session===t.session)&&(x.date===j||String(x.savedAt||'').slice(0,10)===j)))return 'faite';
    if(st().station===nom&&st().network===t.reseau)return 'encours';
    return 'afaire';
  }
  function prochaineStation(r){
    const t=lireTournee();if(!t||(r&&r.network!==t.reseau))return null;
    const i=r?t.stations.indexOf(r.station):-1;
    const ordre=i>=0?[...t.stations.slice(i+1),...t.stations.slice(0,i)]:t.stations;
    const nom=ordre.find(n=>statut(t,n)!=='faite');return nom?{nom,reseau:t.reseau,session:t.session}:null;
  }
  // Stations proposées pour un réseau et une session (la liste dépend de la session en RCO et en Chimie)
  function stationsDe(n,session){
    if(typeof stationsFor!=='function')return [];
    const s0=state.session,b0=state.bioOperation;
    try{state.session=session||null;state.bioOperation=null;
      const a=n==='BIO'?(typeof BIO_EAU_ACTIVITY!=='undefined'?BIO_EAU_ACTIVITY:null):n==='RCO'&&typeof RCO_COMBINED_ACTIVITY!=='undefined'?RCO_COMBINED_ACTIVITY:null;
      let l=stationsFor(n,a);if(n==='BIO'&&!l.length)l=(typeof DATA!=='undefined'&&DATA.BIO_CE)||[];
      const vus=new Set();return l.map(x=>x.nom).filter(x=>x&&!vus.has(x)&&vus.add(x));
    }finally{state.session=s0;state.bioOperation=b0}
  }
  function ouvrirStation(reseau,session,nom){
    if(typeof window.leaveEditedFiche==='function'&&!window.leaveEditedFiche())return;
    if(typeof selectNetwork!=='function')return;
    if(typeof showTab==='function')showTab('new');
    selectNetwork(reseau);
    const pose=(id,v)=>{const e=$(id);if(e&&v&&[...e.options].some(o=>o.value===v)){e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));return true}return false};
    pose('session',session);
    if(reseau==='BIO'&&typeof BIO_EAU_ACTIVITY!=='undefined')pose('activity',BIO_EAU_ACTIVITY);
    if(!pose('station',nom)&&typeof window.openStation==='function'){
      const x=(typeof stationsFor==='function'&&stationsFor(reseau,state.activity).find(s=>s.nom===nom))||{nom};
      window.openStation({...x,network:reseau,nom});
    }
    window.scrollTo({top:0});
  }
  let carteT=null,editionT=null,cleT='';
  function creerCarteT(){
    carteT=document.createElement('div');carteT.className='card guide tourneeCarte';carteT.id='tourneeCarte';
    const nw=$('new');const ref=$('draftBanner');if(ref)ref.after(carteT);else nw?.prepend(carteT);
    carteT.addEventListener('click',clicT);
    carteT.addEventListener('input',e=>{if(e.target.matches('.tvFiltre'))filtrerT(e.target.value)});
    carteT.addEventListener('change',e=>{if(e.target.matches('.tvSession')){editionT.session=e.target.value;editionT.stations=[];dessinerT(true)}});
  }
  function filtrerT(q){q=q.trim().toLowerCase();carteT.querySelectorAll('.tvSt').forEach(b=>{b.hidden=!!q&&!b.dataset.nom.toLowerCase().includes(q)})}
  function clicT(e){
    const b=e.target.closest('button');if(!b)return;const t=lireTournee();
    if(b.matches('.tvPreparer,.tvModifier')){editionT=t?{...t,stations:[...t.stations]}:{date:auj(),reseau:st().network||'',session:st().session||'',stations:[]};dessinerT(true);return}
    if(b.matches('.tvAnnuler')){editionT=null;dessinerT(true);return}
    if(b.matches('.tvValider')){if(!editionT.stations.length)return;ecrireTournee({...editionT,date:auj()});editionT=null;dessinerT(true);if(typeof toast==='function')toast('Tournée du jour enregistrée');return}
    if(b.matches('.tvEffacer')){if(confirm('Effacer la tournée du jour ? (les fiches déjà enregistrées ne sont pas touchées)')){ecrireTournee(null);dessinerT(true)}return}
    if(b.matches('.tvReseau')){editionT.reseau=b.dataset.n;const se=sessionsDe(b.dataset.n);editionT.session=se.length===1?se[0]:'';editionT.stations=[];dessinerT(true);return}
    if(b.matches('.tvSt')){const n=b.dataset.nom,i=editionT.stations.indexOf(n);if(i>=0)editionT.stations.splice(i,1);else editionT.stations.push(n);majChoixT();return}
    if(b.matches('.tvTous')){const l=[...carteT.querySelectorAll('.tvSt:not([hidden])')].map(x=>x.dataset.nom);const tous=l.every(n=>editionT.stations.includes(n));
      editionT.stations=tous?editionT.stations.filter(n=>!l.includes(n)):[...editionT.stations,...l.filter(n=>!editionT.stations.includes(n))];majChoixT();return}
    if(b.matches('.tvOuvrir')&&t){ouvrirStation(t.reseau,t.session,b.dataset.nom);return}
  }
  const sessionsDe=n=>typeof sessions==='function'?sessions(n):[];
  function majChoixT(){
    carteT.querySelectorAll('.tvSt').forEach(b=>{const i=editionT.stations.indexOf(b.dataset.nom);b.classList.toggle('sel',i>=0);b.setAttribute('aria-pressed',i>=0?'true':'false');b.querySelector('.tvOrdre').textContent=i>=0?String(i+1):''});
    const v=carteT.querySelector('.tvValider');if(v){v.disabled=!editionT.stations.length;v.querySelector('span').textContent='Valider la tournée'+(editionT.stations.length?' ('+editionT.stations.length+')':'')}
  }
  function dessinerT(force){
    if(!carteT)creerCarteT();
    const t=lireTournee(),accueil=$('new')?.classList.contains('active')&&!st().station&&!st().editing;
    carteT.hidden=!accueil&&!editionT;
    if(carteT.hidden)return;
    const cle=JSON.stringify([t,editionT&&[editionT.reseau,editionT.session],t&&t.stations.map(n=>statut(t,n))]);
    if(!force&&cle===cleT)return;cleT=cle;
    const lab=n=>typeof netLabel==='function'?netLabel(n):n;
    if(editionT){
      const e=editionT,se=e.reseau?sessionsDe(e.reseau):[],liste=e.reseau&&(!se.length||e.session)?stationsDe(e.reseau,e.session):[];
      carteT.innerHTML='<h2>'+ic('tournee')+' Préparer la tournée du jour</h2>'+
        '<p class="hint">Choisissez le réseau, la session puis les stations prévues aujourd’hui, dans l’ordre de passage.</p>'+
        '<div class="tvReseaux">'+(typeof NETWORKS!=='undefined'?NETWORKS:[]).map(([n])=>'<button type="button" class="chip tvReseau'+(n===e.reseau?' sel':'')+'" data-n="'+esc(n)+'">'+esc(lab(n))+'</button>').join('')+'</div>'+
        (se.length>1?'<label class="tvLab">Campagne / session<select class="tvSession"><option value="">— sélectionner —</option>'+se.map(x=>'<option'+(x===e.session?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>':'')+
        (liste.length?'<div class="tvOutils"><input type="search" class="tvFiltre" placeholder="Rechercher une station" aria-label="Rechercher une station"><button type="button" class="btn ghost small tvTous">Tout / rien</button></div>'+
          '<div class="tvListe">'+liste.map(n=>'<button type="button" class="tvSt" data-nom="'+esc(n)+'" aria-pressed="false"><span class="tvOrdre"></span><span class="tvNom">'+esc(n)+'</span></button>').join('')+'</div>'
          :e.reseau&&(!se.length||e.session)?'<p class="hint">Aucune station programmée pour cette sélection.</p>':'')+
        '<div class="tvActions"><button type="button" class="btn ghost tvAnnuler">Annuler</button><button type="button" class="btn primary tvValider" disabled><span>Valider la tournée</span></button></div>';
      majChoixT();return;
    }
    if(!t){
      carteT.innerHTML='<div class="tvVide"><span class="tvIc">'+ic('tournee')+'</span><div><h2>Tournée du jour</h2><p class="hint">Préparez la liste des stations prévues aujourd’hui : vous suivez l’avancement et passez d’une station à la suivante en un geste.</p></div>'+
        '<button type="button" class="btn primary tvPreparer">Préparer ma tournée</button></div>';
      return;
    }
    const sts=t.stations.map(n=>({n,s:statut(t,n)})),faites=sts.filter(x=>x.s==='faite').length,prochaine=sts.find(x=>x.s!=='faite');
    const LIB={faite:'Faite',encours:'En cours',afaire:'À faire'};
    carteT.innerHTML='<div class="tvTete"><h2>'+ic('tournee')+' Tournée du jour</h2><span class="tvCompte"><b>'+faites+'</b> / '+sts.length+' faite'+(faites>1?'s':'')+'</span></div>'+
      '<p class="tvSous">'+esc([lab(t.reseau),t.session].filter(Boolean).join(' · '))+'</p>'+
      '<div class="tvProg" role="progressbar" aria-valuemin="0" aria-valuemax="'+sts.length+'" aria-valuenow="'+faites+'"><span style="width:'+(sts.length?faites/sts.length*100:0)+'%"></span></div>'+
      '<ol class="tvEtapes">'+sts.map((x,i)=>'<li><button type="button" class="tvOuvrir '+x.s+(prochaine&&x===prochaine?' prochaine':'')+'" data-nom="'+esc(x.n)+'">'+
        '<span class="tvNum">'+(x.s==='faite'?ic('coche'):i+1)+'</span><span class="tvNom">'+esc(x.n)+'</span><span class="tvEtat">'+(prochaine&&x===prochaine&&x.s==='afaire'?'Suivante':LIB[x.s])+'</span>'+ic('suivant')+'</button></li>').join('')+'</ol>'+
      (faites===sts.length&&sts.length?'<p class="tvBravo">'+ic('coche')+' Toutes les stations de la tournée sont faites.</p>':'')+
      '<div class="tvActions"><button type="button" class="btn ghost small tvModifier">Modifier</button><button type="button" class="btn ghost small tvEffacer">Effacer la tournée</button></div>';
  }

  /* =====================================================================
     5. Photos du site placées autour d'un petit plan de la rivière
     Courant de gauche à droite : amont à gauche, aval à droite, rive gauche en haut (à gauche en regardant
     vers l'aval), rive droite en bas. Seule la disposition change (fiche-guidage.css) : prise de vue et
     classement des photos restent ceux de js/people-stations-core.js.
     ===================================================================== */
  const VUES=['Amont','Aval','Rive gauche','Rive droite'];
  // Petit paysage de rivière vu du dessus : berges en herbe avec arbres, grève de sable, eau qui s'écoule
  // de gauche à droite (vaguelettes animées, immobiles si l'appareil demande moins d'animations).
  function riviereSvg(){
    const W=1200,H=700,vag=[],T=[];
    for(let row=0;row<6;row++){const y=300+row*22,dx=(row%2)*40;let d='';
      for(let x=-160+dx;x<W+160;x+=120)d+='M'+x+' '+y+'q15 -7 30 0t30 0 ';vag.push('<path d="'+d+'"/>')}
    // arbres sur les deux berges (positions fixes : le dessin est le même à chaque affichage)
    [[40,60],[130,150],[250,40],[330,190],[470,90],[560,200],[690,50],[760,170],[880,110],[990,40],[1080,180],[1170,90],
     [60,640],[170,530],[290,660],[400,560],[520,650],[640,540],[740,660],[850,580],[960,670],[1050,550],[1150,640]]
      .forEach(([x,y],i)=>T.push([x,y,20+i%4*6]));
    const arbres=T.map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#5E9E48"/><circle cx="'+(x-r*.25)+'" cy="'+(y-r*.25)+'" r="'+Math.round(r*.55)+'" fill="#7DBB62"/>').join('');
    const herbes=[[200,250],[420,240],[600,250],[820,236],[1000,248],[120,470],[360,460],[700,466],[930,458],[1120,468]]
      .map(([x,y])=>'<path d="M'+x+' '+y+'l4-10M'+(x+6)+' '+y+'v-12M'+(x+12)+' '+y+'l-4-10"/>').join('');
    return '<svg class="pgPaysage" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
      '<rect width="'+W+'" height="'+H+'" fill="#B7DA9C"/>'+
      '<path d="M0 252C200 236 380 270 600 254S1000 236 1200 252V452C1000 468 820 440 600 456S200 470 0 452Z" fill="#E8D9A8"/>'+
      '<path d="M0 268C200 252 380 286 600 270S1000 252 1200 268V436C1000 452 820 424 600 440S200 454 0 436Z" fill="#6FB6E3"/>'+
      '<path d="M0 316C250 304 450 330 650 318S1000 304 1200 316V390C1000 402 800 380 600 394S200 404 0 390Z" fill="#4E9FD6"/>'+
      '<g class="pgVagues" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round">'+vag.join('')+'</g>'+
      '<g fill="#8C9AA6"><ellipse cx="300" cy="446" rx="13" ry="7"/><ellipse cx="322" cy="450" rx="8" ry="5"/><ellipse cx="900" cy="262" rx="12" ry="6"/></g>'+
      arbres+'<g stroke="#5E9E48" stroke-width="3" stroke-linecap="round">'+herbes+'</g></svg>';
  }
  function planPhotos(){
    const h=document.querySelector('.photoGroups');if(!h)return;
    if(!h.classList.contains('planRiviere')){
      h.classList.add('planRiviere');
      const r=document.createElement('div');r.className='guide pgRiviere';r.setAttribute('aria-hidden','true');
      r.innerHTML=riviereSvg()+'<span class="pgEtiquette"><span class="pgFleche">'+ic('suivant')+'</span><span class="pgSens">Sens du courant</span><span class="pgFleche">'+ic('suivant')+'</span></span>';
      h.prepend(r);
      const c=document.createElement('div');c.className='guide pgCompte';h.before(c);
    }
    const faites=VUES.filter(v=>h.querySelector('.photoGroup[data-vue="'+v+'"]')?.classList.contains('fait')).length;
    const c=h.previousElementSibling;if(c?.classList.contains('pgCompte')){c.textContent=faites+' / 4 vues';c.classList.toggle('complet',faites===4)}
  }

  /* =====================================================================
     6. Échantillonnage (partie 5) : pictogrammes sur les intitulés et sur les choix
     Écran seulement (éléments .guide, ignorés par la fiche imprimée).
     ===================================================================== */
  const G='fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
  const pic=(corps,cls)=>'<svg class="pic '+cls+'" viewBox="0 0 24 24" aria-hidden="true"><g '+G+'>'+corps+'</g></svg>';
  const P5={
    goutte:'<path d="M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/>',
    gouttes:'<path d="M7 4s-3.5 3.8-3.5 6.4a3.5 3.5 0 0 0 7 0C10.5 7.8 7 4 7 4zM17 4s-3.5 3.8-3.5 6.4a3.5 3.5 0 0 0 7 0C20.5 7.8 17 4 17 4zM12 12s-3.5 3.8-3.5 6.4a3.5 3.5 0 0 0 7 0c0-2.6-3.5-6.4-3.5-6.4z"/>',
    autre:'<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
    direct:'<rect x="9" y="2.5" width="6" height="11" rx="1.5"/><path d="M10.5 2.5V1.5h3v1"/><path d="M3 15.5c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0M3 20c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0"/>',
    seau:'<path d="M4.5 9h15l-1.8 11.5H6.3z"/><path d="M6.5 9a5.5 5.5 0 0 1 11 0"/><path d="M6 13.5h12" stroke-opacity=".5"/>',
    oui:'<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7 5.3-5.5"/>',
    non:'<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    pompe:'<rect x="3.5" y="11" width="10" height="9" rx="1.5"/><path d="M8.5 11V6.5h8V20M16.5 9.5h4M18.5 7.5v4M6.5 15.5h4"/>',
    seringue:'<path d="M18 3l3 3M19.5 4.5l-3 3M16.5 7.5l-9 9-3.5 1 1-3.5 9-9z"/><path d="M5.5 18.5 3 21M10.5 9.5l2 2M8.5 11.5l2 2"/>',
    glaciere:'<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 12.5h18M9 9V6h6v3"/><path d="M12 14.5v4M10.3 15.5l3.4 2M10.3 17.5l3.4-2" stroke-opacity=".7"/>',
    camion:'<path d="M2.5 6.5h11v10h-11zM13.5 10h4l3 3.5v3h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/><path d="M8 8.5v5.5M5.6 9.8l4.8 2.9M5.6 12.7l4.8-2.9" stroke-opacity=".8"/>',
    pastilles:'<circle cx="8" cy="12" r="4.5"/><circle cx="17.5" cy="12" r="3.5"/><path d="M8 9.5v5M6 11.5l2-2 2 2M17.5 10.5v3M16 12l1.5 1.5L19 12"/>',
    thermo:'<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v7.5"/>',
    enregistreur:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M6.5 14.5l3-3.5 3 2.5 4.5-5.5"/>',
    feuille:'<path d="M5 19c0-8 5-13.5 14-14-.5 9-6 14-14 14zM5 19l7.5-7.5"/>',
    metaux:'<path d="M3 18l3-7h12l3 7zM7.5 11l1.5-4h6l1.5 4"/>',
    flacon:'<path d="M10 2.5h4M10.5 2.5v4L7 11v9a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 17 20v-9l-3.5-4.5v-4"/><path d="M7 14h10"/>',
    entonnoir:'<path d="M3.5 4h17l-6.5 8v6l-4 2.5V12z"/>',
    calendrier:'<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    horloge:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    eprouvette:'<path d="M7 3h10M8.5 3v16a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V3M8.5 8h3M8.5 12h3M8.5 16h3"/>',
    pipette:'<path d="M14.5 3.5l6 6M17.5 6.5l-9 9-3 1 1-3 9-9"/><path d="M5 19.5c0 1-1.5 1.8-1.5 1.8S2 20.5 2 19.5s1.5-2.3 1.5-2.3S5 18.5 5 19.5z"/>',
    code:'<path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12"/>',
    note:'<path d="M5 3.5h10l4 4v13H5z"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
    personne:'<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5a7 7 0 0 1 14 0"/>'
  };
  const CHOIX5={'Ponctuel':'goutte','Composite':'gouttes','Autre':'autre','Direct':'direct','Seau / intermédiaire':'seau','Oui':'oui','Non':'non',
    'Sous vide à l’aide d’une pompe':'pompe','À l’aide d’une seringue + filtre':'seringue','Glacières + blocs eutectiques':'glaciere',
    'Véhicule réfrigéré':'camion','Pastilles min/max':'pastilles','Thermomètre flacon':'thermo','Enregistreur':'enregistreur',
    'Chlorophylle':'feuille','Métaux':'metaux','Déjà présent dans le flacon':'flacon','Glacière + blocs eutectiques':'glaciere'};
  const TITRES5=[[/^Type d.échantillonnage/i,'flacon'],[/^Mode de prélèvement/i,'seau'],[/^Échantillons filtrés/i,'entonnoir'],
    [/^Date de filtration/i,'calendrier'],[/^Heure de filtration/i,'horloge'],[/^Volume filtré/i,'eprouvette'],[/^Mode de filtration/i,'pompe'],
    [/^Agents de conservation/i,'pipette'],[/^Date (et|\/) heure/i,'horloge'],[/^ID échantillon/i,'code'],[/^Référence flaconnage/i,'flacon'],
    [/^Température (au départ|à réception)/i,'thermo'],[/^Transporteur/i,'camion'],[/^Observations/i,'note'],[/^Transport$/i,'camion']];
  function illustrerEchantillonnage(){
    const card=$('sampleCard');if(!card||card.classList.contains('hide'))return;
    card.querySelectorAll('.field > label:not(.radio):not(.check), h3').forEach(l=>{
      if(l.querySelector('.picTitre'))return;
      const t=(l.textContent||'').trim(),m=TITRES5.find(([re])=>re.test(t));if(!m)return;
      l.insertAdjacentHTML('afterbegin','<span class="guide picTitre">'+pic(P5[m[1]],'picTitreSvg')+'</span>');l.classList.add('avecPicTitre');
    });
    card.querySelectorAll('label.radio, label.check, .choixRapides .choix').forEach(l=>{
      if(l.querySelector('.picChoix'))return;
      const tx=(l.textContent||'').trim(),k=CHOIX5[tx]||CHOIX5[(l.dataset.v||'').trim()]||(!tx?CHOIX5[(l.querySelector('input')?.value||'').trim()]:null);if(!k)return;
      const h='<span class="guide picChoix">'+pic(P5[k],'')+'</span>';
      const inp=l.querySelector('input');if(inp)inp.insertAdjacentHTML('afterend',h);else l.insertAdjacentHTML('afterbegin',h);
      l.classList.add('avecPicChoix');
    });
  }

  /* ---------- Relais commun ---------- */
  function cycle(){preparerChamps();appliquerEtapes();brancherEnregistrement();dessinerT();planPhotos();illustrerEchantillonnage()}
  setInterval(cycle,1500);
  document.addEventListener('DOMContentLoaded',cycle);
  document.addEventListener('change',()=>setTimeout(cycle,60),true);
  document.addEventListener('click',e=>{if(e.target.closest?.('.tab,#networks,.chip,#draftRestoreBtn,.listcard button'))setTimeout(cycle,80)},true);
  window.saisiePlus={fermerPave:fermer,ecranFin,releverMesures,lireTournee,ecrireTournee,prochaineStation,ouvrirStation,surFiche:()=>dessinerT(true)};
})();
