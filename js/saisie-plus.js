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
  // Plan sobre vu du dessus : un ruban d'eau bleu, le courant va d'amont (gauche) vers l'aval (droite).
  // Le cours d'eau occupe toute la hauteur du cadre : les deux berges ne sont plus qu'un liseré en haut et en bas.
  // Courant : rangées de chevrons › qui glissent d'amont vers l'aval (calque .pgChevrons, motif CSS à taille fixe :
  // jamais déformé quel que soit le format du cadre ; immobile si l'appareil demande moins d'animations).
  function riviereSvg(){
    const W=1200,H=700;
    return '<svg class="pgPaysage" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">'+
      '<defs><linearGradient id="pgEau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C4E2F4"/><stop offset=".5" stop-color="#A9D5EE"/><stop offset="1" stop-color="#C4E2F4"/></linearGradient></defs>'+
      '<rect width="'+W+'" height="'+H+'" fill="url(#pgEau)"/>'+
      '<path d="M0 0H1200V14C1000 24 800 6 600 16S200 24 0 12Z" fill="#E4EEF4"/><path d="M0 700H1200V686C1000 676 800 694 600 684S200 676 0 688Z" fill="#E4EEF4"/>'+
      '<path d="M0 12C200 24 400 6 600 16S1000 24 1200 14M0 688C200 676 400 694 600 684S1000 676 1200 686" fill="none" stroke="#8FC3E2" stroke-width="3" vector-effect="non-scaling-stroke"/>'+
      '</svg><div class="pgChevrons"></div>';
  }
  function planPhotos(){
    const h=document.querySelector('.photoGroups');if(!h)return;
    if(!h.classList.contains('planRiviere')){
      h.classList.add('planRiviere');
      const r=document.createElement('div');r.className='guide pgRiviere';r.setAttribute('aria-hidden','true');
      r.innerHTML=riviereSvg()+'<span class="pgEtiquette"><span class="pgFleche">'+ic('suivant')+'</span><span class="pgSens">Écoulement naturel<small>sans influence de la marée</small></span><span class="pgFleche">'+ic('suivant')+'</span></span>';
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
  const pic=(corps,cls,ic)=>'<svg class="pic '+cls+'"'+(ic?' data-ic="'+ic+'"':'')+' viewBox="0 0 24 24" aria-hidden="true"><g '+G+'>'+corps+'</g></svg>';
  const P5={
    goutte:'<path class="aTombe" d="M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/>',
    gouttes:'<path class="aTombe" d="M7 4s-3.5 3.8-3.5 6.4a3.5 3.5 0 0 0 7 0C10.5 7.8 7 4 7 4z"/><path class="aTombe t1" d="M17 4s-3.5 3.8-3.5 6.4a3.5 3.5 0 0 0 7 0C20.5 7.8 17 4 17 4z"/><path class="aTombe t2" d="M12 12s-3.5 3.8-3.5 6.4a3.5 3.5 0 0 0 7 0c0-2.6-3.5-6.4-3.5-6.4z"/>',
    autre:'<circle class="aPoint3" cx="6" cy="12" r="1.3"/><circle class="aPoint3 d1" cx="12" cy="12" r="1.3"/><circle class="aPoint3 d2" cx="18" cy="12" r="1.3"/>',
    direct:'<g class="aPlonge"><rect x="9" y="2.5" width="6" height="11" rx="1.5"/><path d="M10.5 2.5V1.5h3v1"/></g><path class="aVague" d="M3 15.5c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0"/><path class="aVague v1" d="M3 20c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0"/>',
    seau:'<g class="aSeau"><path class="aEauSeau" opacity="0" d="M5.2 13.5h13.6l-1.1 7H6.3z"/><path d="M4.5 9h15l-1.8 11.5H6.3z"/><path d="M6.5 9a5.5 5.5 0 0 1 11 0"/><path class="aRemplit" d="M6 13.5h12" stroke-opacity=".5"/></g><circle class="aGoutteSeau" opacity="0" cx="12" cy="21.3" r=".7"/><path class="aVagueSeau" opacity="0" d="M1.5 22.6c1.7-1 3.3-1 5 0s3.3 1 5 0 3.3-1 5 0 3.3 1 5 0"/>',
    oui:'<circle class="aRond" cx="12" cy="12" r="8.5"/><path class="aCoche" pathLength="1" d="M8 12.3l2.7 2.7 5.3-5.5"/>',
    non:'<circle class="aRond" cx="12" cy="12" r="8.5"/><path class="aCroix" pathLength="1" d="M9 9l6 6"/><path class="aCroix c1" pathLength="1" d="M15 9l-6 6"/>',
    pompe:'<rect x="3.5" y="11" width="10" height="9" rx="1.5"/><path class="aTuyau" d="M8.5 11V6.5h8V20"/><path class="aLevier" d="M16.5 9.5h4M18.5 7.5v4"/><path d="M6.5 15.5h4"/>',
    seringue:'<path class="aPiston" d="M18 3l3 3M19.5 4.5l-3 3"/><path d="M16.5 7.5l-9 9-3.5 1 1-3.5 9-9z"/><path d="M5.5 18.5 3 21M10.5 9.5l2 2M8.5 11.5l2 2"/><circle class="aGoutteAig" opacity="0" cx="2.7" cy="21.6" r=".8"/>',
    glaciere:'<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 12.5h18M9 9V6h6v3"/><path class="aFlocon" d="M12 14.5v4M10.3 15.5l3.4 2M10.3 17.5l3.4-2" stroke-opacity=".7"/><path class="aFroid" opacity="0" d="M5.5 7.5c.7-.9-.7-1.6 0-2.5"/><path class="aFroid f1" opacity="0" d="M18.5 7.5c.7-.9-.7-1.6 0-2.5"/>',
    camion:'<g class="aCamion"><path d="M2.5 6.5h11v10h-11zM13.5 10h4l3 3.5v3h-7"/><path class="aFlocon" d="M8 8.5v5.5M5.6 9.8l4.8 2.9M5.6 12.7l4.8-2.9" stroke-opacity=".8"/></g><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/><path class="aVitesse" opacity="0" d="M.4 9.5h1.4"/><path class="aVitesse v1" opacity="0" d="M.2 13h1.6"/>',
    pastilles:'<circle cx="8" cy="12" r="4.5"/><circle cx="17.5" cy="12" r="3.5"/><path class="aMonte" d="M8 9.5v5M6 11.5l2-2 2 2"/><path class="aDescend" d="M17.5 10.5v3M16 12l1.5 1.5L19 12"/>',
    thermo:'<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path class="aMercure" d="M12 9v7.5"/>',
    enregistreur:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path class="aCourbe" pathLength="1" d="M6.5 14.5l3-3.5 3 2.5 4.5-5.5"/><circle class="aRec" opacity="0" cx="6.5" cy="8" r=".9"/>',
    feuille:'<path class="aFeuille" d="M5 19c0-8 5-13.5 14-14-.5 9-6 14-14 14zM5 19l7.5-7.5"/>',
    metaux:'<path class="aLingot" d="M3 18l3-7h12l3 7zM7.5 11l1.5-4h6l1.5 4"/><path class="aBrille" opacity="0" d="M19.5 2.5v3M18 4h3"/>',
    flacon:'<path d="M10 2.5h4M10.5 2.5v4L7 11v9a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 17 20v-9l-3.5-4.5v-4"/><path class="aNiveauFlacon" d="M7 14h10"/><circle class="aBulle2" opacity="0" cx="10.5" cy="19.5" r=".7"/><circle class="aBulle2 b1" opacity="0" cx="13.5" cy="18.5" r=".6"/>',
    entonnoir:'<path d="M3.5 4h17l-6.5 8v6l-4 2.5V12z"/>',
    calendrier:'<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    horloge:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    eprouvette:'<path d="M7 3h10M8.5 3v16a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2V3M8.5 8h3M8.5 12h3M8.5 16h3"/>',
    pipette:'<path d="M14.5 3.5l6 6M17.5 6.5l-9 9-3 1 1-3 9-9"/><path d="M5 19.5c0 1-1.5 1.8-1.5 1.8S2 20.5 2 19.5s1.5-2.3 1.5-2.3S5 18.5 5 19.5z"/>',
    code:'<path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12"/>',
    note:'<path d="M5 3.5h10l4 4v13H5z"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
    personne:'<circle class="aTete" cx="12" cy="7.5" r="3.5"/><path d="M5 20.5a7 7 0 0 1 14 0"/>',
    chrono:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 1.5M9.5 2.5h5M12 2.5v3.5M18.5 6.5l1.5-1.5"/>',
    batiment:'<path d="M3.5 20.5h17M6 20.5V8.5l6-4.5 6 4.5v12"/><path d="M10 20.5v-5h4v5M9.5 11.5h.01M14.5 11.5h.01"/>',
    globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path class="aLentille" d="M12 3.5c2.5 2.4 3.5 5.3 3.5 8.5s-1 6.1-3.5 8.5c-2.5-2.4-3.5-5.3-3.5-8.5s1-6.1 3.5-8.5z"/><path class="aMeridien" opacity="0" d="M12 3.5a8.5 8.5 0 0 1 0 17"/><path class="aMeridien m1" opacity="0" d="M12 3.5a8.5 8.5 0 0 1 0 17"/><path class="aMeridien m2" opacity="0" d="M12 3.5a8.5 8.5 0 0 1 0 17"/>',
    livre:'<path d="M4.5 5.5a2 2 0 0 1 2-2h13v14h-13a2 2 0 0 0-2 2z"/><path d="M4.5 19.5a2 2 0 0 0 2 2h13v-4M8.5 8h7M8.5 11.5h5"/>',
    version:'<path d="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5z"/><circle cx="8" cy="8.5" r="1.4"/>',
    cible:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9"/>',
    repere:'<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    equipe:'<circle cx="9" cy="8" r="3"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="9" r="2.4"/><path d="M15.5 14.3a4.6 4.6 0 0 1 5 5.2"/>',
    insecte:'<ellipse cx="12" cy="14" rx="3.5" ry="5.5"/><circle cx="12" cy="6.3" r="2"/><path d="M8.5 11 4.5 9M8.5 14.5H4M8.5 17.5 5 20M15.5 11l4-2M15.5 14.5H20M15.5 17.5 19 20M11 4.6 9.5 2.5M13 4.6l1.5-2.1"/>',
    diatomee:'<ellipse cx="12" cy="12" rx="9" ry="4.5"/><path d="M5 12h14M8 9.3v5.4M12 7.5v9M16 9.3v5.4"/>',
    plante:'<path d="M12 21v-9M12 12c0-4 3-7 7.5-7.5C19 9 16 12 12 12zM12 15.5c0-3-2.5-5.5-6.5-6 .5 3.5 3 6 6.5 6zM5.5 21h13"/>',
    largeur:'<path d="M6.5 12h11M9 9.5 6.5 12 9 14.5M15 9.5l2.5 2.5-2.5 2.5M3.5 5v14M20.5 5v14"/>',
    profondeur:'<path d="M3 6c1.5-1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0"/><path d="M12 9v11M9.5 17.5 12 20l2.5-2.5M6.5 21h11"/>',
    sediment:'<path d="M3 7.5c3-1.5 6 1.5 9 0s6 1.5 9 0M3 12.5h18M3 17.5h18"/><circle cx="7" cy="15" r=".9"/><circle cx="13" cy="15" r=".9"/><circle cx="17.5" cy="20" r=".9"/><circle cx="9.5" cy="20" r=".9"/>',
    gants:'<path d="M7.5 21v-4.5L4.5 12a1.5 1.5 0 0 1 2.6-1.5l1.4 2V5a1.5 1.5 0 0 1 3 0v6V3.8a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V15c0 3-1.5 4.5-2.5 6"/>',
    regle:'<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3M10.5 8v4.5M14.5 8v3M18.5 8v4.5"/>',
    pelle:'<g class="aPelle"><path d="M14 3.5l6.5 6.5M17.2 6.8 10.5 13.5"/><path d="M10.5 13.5c-1.8-1.8-4.3-1.6-5.6-.3l-1.4 1.4c1 3.2 2.9 5.1 6 6l1.4-1.4c1.3-1.3 1.5-3.9-.4-5.7z"/></g><circle class="aTerre" opacity="0" cx="5.5" cy="20.6" r=".7"/><circle class="aTerre t1" opacity="0" cx="8.2" cy="21.4" r=".6"/>',
    benne:'<path class="aCable" d="M12 2.5V8"/><g class="aBenne"><path d="M6.5 8h11l2.5 5.5c-2 2.5-4.7 3.5-8 3.5s-6-1-8-3.5zM12 8v9"/></g><path d="M9 20.5h6"/>',
    carotte:'<g class="aCarotte"><rect x="8.5" y="2.5" width="7" height="19" rx="1.5"/><path class="aCouche" d="M8.5 8h7"/><path class="aCouche c1" d="M8.5 12.5h7"/><path class="aCouche c2" d="M8.5 17h7"/></g>',
    tamis:'<ellipse cx="12" cy="8" rx="8.5" ry="3"/><path d="M3.5 8v3c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3V8M10 17.5h.01M13.5 19.5h.01M12 21h.01M11.5 16h.01"/>',
    grains:'<circle class="aGrainG" cx="7" cy="8" r="2.5"/><circle class="aGrainG g1" cx="15.5" cy="7" r="1.8"/><circle class="aGrainG g2" cx="11.5" cy="13" r="2"/><circle class="aGrainG g3" cx="17" cy="15.5" r="2.6"/><circle class="aGrainG g4" cx="6.5" cy="17" r="1.7"/>',
    grainsFins:'<circle class="aGrainF g0" cx="6" cy="7" r="1"/><circle class="aGrainF g1" cx="10.5" cy="9" r="1"/><circle class="aGrainF g2" cx="15" cy="6.5" r="1"/><circle class="aGrainF g3" cx="18" cy="11" r="1"/><circle class="aGrainF g4" cx="8" cy="13.5" r="1"/><circle class="aGrainF g5" cx="13" cy="13" r="1"/><circle class="aGrainF g6" cx="16.5" cy="17" r="1"/><circle class="aGrainF g7" cx="10.5" cy="18" r="1"/><circle class="aGrainF g8" cx="5.5" cy="18.5" r="1"/>',
    meteo:'<circle cx="8.5" cy="8.5" r="3.3"/><path d="M8.5 2.3v1.4M2.3 8.5h1.4M4 4l1 1M13 4l-1 1"/><path d="M8.5 20.5h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.3A2.9 2.9 0 0 0 8.5 20.5z"/>',
    seuil:'<path d="M2.5 9c1.5-1 3 1 4.5 0s3 1 4.5 0M2.5 13h9V9M11.5 13v7.5M15 17c1.5-1 3 1 5.5 0M15 20.5c1.5-1 3 1 5.5 0M11.5 9.5c1.5 0 3 2 3.5 6"/>',
    vagues:'<path d="M3 8c1.5-1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M3 12.5c1.5-1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M3 17c1.5-1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0"/>',
    abords:'<path d="M2.5 20h19M7 20v-5M7 15a3.6 3.6 0 1 1 0-7.2A3.6 3.6 0 0 1 7 15zM13 20l2.2-7h3.6l2.2 7"/>',
    irisation:'<path d="M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/><path d="M9 15.5a3 3 0 0 1 3-3M9.3 18.3a5.5 5.5 0 0 1 5.4-5.6" stroke-opacity=".6"/>',
    mousse:'<circle cx="8" cy="14.5" r="4"/><circle cx="15.5" cy="10" r="3"/><circle cx="16.5" cy="17.5" r="2"/><circle cx="9" cy="6" r="1.8"/>',
    branche:'<path d="M3 17.5 21 7M9 14.2 7.5 9.5M14 11.3l3.7 1.4M16.8 9.7l.9-3.7"/>',
    boue:'<path d="M3 15c2-1.3 3.5 1 5.5 0s3.5-1.3 5.5 0 3.5 1.3 5.5 0M5 19.5h14"/><circle cx="9" cy="9" r="1.6"/><circle cx="14" cy="7" r="2"/>',
    dechet:'<path d="M6 7.5h12M10 7.5V5h4v2.5M7.5 7.5l1 13h7l1-13M10.5 11v6M13.5 11v6"/>',
    palette:'<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.3 0 1.8-.9 1.4-2-.5-1.3.3-2.5 1.7-2.5H17a3.5 3.5 0 0 0 3.5-3.5c0-5-3.8-9-8.5-9z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
    oeil:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    odeur:'<path d="M7 20.5c0-3 3-3.5 3-7s-3-4-3-7M12 20.5c0-3 3-3.5 3-7s-3-4-3-7M17 20.5c0-3 3-3.5 3-7s-3-4-3-7"/>',
    ombre:'<circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V21M5 21h14M14.5 21l3-3M9.5 21l3-3"/>',
    tendance:'<path d="M3 17l5.5-5.5 4 4L21 7"/><path d="M15.5 7H21v5.5"/>',
    debit:'<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/>',
    bouclier:'<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/><path d="M8.8 12.2 11 14.4l4.2-4.4"/>',
    blanc:'<path d="M10 2.5h4M10.5 2.5v4L7 11v9a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 17 20v-9l-3.5-4.5v-4"/><path d="M10 16h4" stroke-dasharray="1.5 2"/>',
    duplicata:'<path d="M4.5 3h4M5 3v3L3 9.5v10a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1v-10L8 6V3M15.5 3h4M16 3v3l-2 3.5v10a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1v-10L19 6V3"/>',
    outil:'<path d="M15 4.5a4.5 4.5 0 0 0-4.3 5.8L4 17a2.1 2.1 0 0 0 3 3l6.7-6.7A4.5 4.5 0 0 0 19.5 9l-2.8 2.8-3-.5-.5-3L16 5.5a4.5 4.5 0 0 0-1-1z"/>',
    alerte:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2h.01"/>',
    bulle:'<path d="M4 5h16v11H9.5L4 20z"/><path d="M8 9.5h8M8 12.5h5"/>',
    appareil:'<path d="M3.5 8h3L8 5.5h8L17.5 8h3v11.5h-17z"/><circle cx="12" cy="13.5" r="3.5"/>',
    crayon:'<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5zM14 6.5l3 3"/>',
    liste:'<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>',
    signature:'<path d="M3 16.5c2.5 0 3.5-9 6-9s-1 9 1.5 9 2.5-5 4.5-5 1 4 3 4h3M3 20.5h18"/>',
    sonde:'<rect x="7" y="2.5" width="10" height="9" rx="2"/><path d="M10 6h4M12 11.5v6.5M10 18h4l-2 3.5z"/>',
    balance:'<path d="M12 4v16M7 20.5h10M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
    poisson:'<path d="M3 12c3-4.5 9-5.5 14 0-5 5.5-11 4.5-14 0zM17 12l4-3.5v7z"/><circle cx="8" cy="11" r=".9"/>',
    puits:'<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17c1.3-.9 2.7.9 4 0s2.7.9 4 0"/>',
    adn:'<path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9M9 6.5h6M9 17.5h6"/>',
    carte:'<path d="M3.5 6.5 9 4l6 2.5 5.5-2.5v13L15 19.5 9 17l-5.5 2.5z"/><path d="M9 4v13M15 6.5v13"/>',
    usine:'<path d="M3 20.5V11l5 3v-3l5 3v-3l5 3V4h3v16.5z"/><path d="M7 17.5h2M12 17.5h2"/>',
    inconnu:'<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.6a2.4 2.4 0 1 1 3.3 2.2c-.6.3-1 .8-1 1.5v.5M12 16.5v.1"/>',
    sinueux:'<path d="M5 21c0-5 7-3.5 7-9s7-4 7-9"/>',recalibre:'<path d="M8 3v18M16 3v18M5 6h3M5 12h3M5 18h3M16 6h3M16 12h3M16 18h3"/>',rectiligne:'<path d="M8.5 3v18M15.5 3v18"/>',
    meandres:'<path d="M3 17c2.5 0 2.5-9 5-9s2.5 9 5 9 2.5-9 5-9h3"/>',ile:'<path d="M4 4c4 3 4 13 0 16M20 4c-4 3-4 13 0 16"/><ellipse cx="12" cy="12" rx="2.3" ry="4.5"/>',
    microscope:'<path d="M9 3.5h4M10 3.5v8h2v-8M7 20.5h11M11 11.5V14M15.5 20.5a6 6 0 0 0-3-10.5M9 17.5h5"/>'
  };
  const CHOIX5={'Ponctuel':'goutte','Composite':'gouttes','Autre':'autre','Direct':'direct','Seau / intermédiaire':'seau','Oui':'oui','Non':'non',
    'Sous vide à l’aide d’une pompe':'pompe','À l’aide d’une seringue + filtre':'seringue','Glacières + blocs eutectiques':'glaciere',
    'Véhicule réfrigéré':'camion','Pastilles min/max':'pastilles','Thermomètre flacon':'thermo','Enregistreur':'enregistreur',
    'Chlorophylle':'feuille','Métaux':'metaux','Déjà présent dans le flacon':'flacon','Glacière + blocs eutectiques':'glaciere',
    'Autre, préciser':'autre','Autre:':'autre','Intermédiaire (benne à sédiments, pelle…)':'pelle','Drague manuelle':'pelle',
    'Benne de type « Van Veen »':'benne','Benne de type « Ekman »':'benne','Carottier':'carotte','< 2 mm':'grains','< 0,63 mm':'grainsFins',
    'RGFG 95 / UTM 22N':'globe','RGFG 95 / UTM 21N':'globe',
    'Inconnu':'inconnu','Sinueux':'sinueux','Recalibré':'recalibre','Rectiligne':'rectiligne','Méandres':'meandres','Île':'ile','Éthanol':'pipette','Formol':'pipette'};
  // Intitulé → pictogramme (le premier motif qui correspond l'emporte : du plus précis au plus général)
  const TITRES5=[[/^Ichtyofaune/i,'poisson'],[/^Marnage/i,'vagues'],[/^Tracé du lit/i,'carte'],[/^Dépôt sur le fond/i,'sediment'],[/^Vitesse du courant/i,'debit'],[/^Faciès/i,'vagues'],
    [/^Code étude|^Code échantillon/i,'code'],[/^Saison/i,'calendrier'],[/^Double prélèvement/i,'duplicata'],[/^Type de cours d.eau/i,'vagues'],[/^Substrats artificiels|^PEZSML/i,'repere'],[/^Matériel$/i,'outil'],
    [/^Code station/i,'code'],[/^Code masse d.eau/i,'goutte'],[/^Bassin/i,'carte'],[/^Statut/i,'version'],[/^Pressions/i,'usine'],[/^Opérateur/i,'batiment'],[/^Type d.échantillonnage|^Méthode d.échantillonnage/i,'flacon'],[/^Mode de prélèvement/i,'seau'],[/^Échantillons filtrés|^Mode de filtration|^Filtre|^Pré-traitement/i,'entonnoir'],
    [/^Date de filtration/i,'calendrier'],[/^Heure de filtration/i,'horloge'],[/^Volume|^Vf /i,'eprouvette'],
    [/^Agents de conservation|fixateur/i,'pipette'],[/^ID échantillon|^Identification|^Référence|^Traçabilité/i,'code'],
    [/^Température|^Suivi (de la )?température/i,'thermo'],[/^Transporteur|^Transport|envoi au laboratoire|arrivée au laboratoire/i,'camion'],
    [/^Moyen de refroidissement|enceinte réfrigérée/i,'glaciere'],
    [/^Prélèvement réalisé/i,'flacon'],[/sédiments/i,'sediment'],[/^Heure de début|^Heure début|début purge/i,'chrono'],[/^Durée/i,'chrono'],
    [/^Heure|^Date (et|\/) heure|^Date \/ heure/i,'horloge'],[/^Date|^Session/i,'calendrier'],[/^Organisme/i,'batiment'],[/^Projection/i,'globe'],
    [/^Version de la méthode/i,'version'],[/^Procédure|^Méthode$|^Méthode de purge/i,'livre'],
    [/^X théorique|^Y théorique|^Point de référence|^Zone de prélèvement représentative/i,'cible'],
    [/^X terrain|^Y terrain|^Lieu précis|^Localisation|^Nature du point/i,'repere'],[/^Préleveur|^Équipe/i,'equipe'],
    [/^Eau prélevée/i,'goutte'],[/^Invertébrés/i,'insecte'],[/Diatomées/i,'diatomee'],[/macrophytes/i,'plante'],
    [/^Largeur|^Distance berge/i,'largeur'],[/^Profondeur|^Niveau|^Lecture échelle/i,'profondeur'],[/gants/i,'gants'],[/^Hauteur prélevée/i,'regle'],
    [/outil de prélèvement|^Moyen d.échantillonnage/i,'pelle'],[/^Granulométrie/i,'grains'],[/tamisage/i,'tamis'],
    [/^Météo|météorologiques/i,'meteo'],[/seuil/i,'seuil'],[/^Type de prélèvement/i,'seau'],[/hydrolog|marée/i,'vagues'],
    [/^Aspect des abords/i,'abords'],[/^Irisations/i,'irisation'],[/^Mousse/i,'mousse'],[/ligneux/i,'branche'],[/^Boues/i,'boue'],
    [/^Autres corps/i,'dechet'],[/^Teinte|^Coloration/i,'palette'],[/^Limpidité|Secchi|^Transparence/i,'oeil'],[/^Odeur/i,'odeur'],
    [/^Ombrage/i,'ombre'],[/^Tendance débit/i,'tendance'],[/^Débit/i,'debit'],
    [/^Contrôle qualité|^Type de contrôle/i,'bouclier'],[/^Blanc de terrain/i,'blanc'],[/^Duplicata/i,'duplicata'],[/^Contrôle matériel/i,'outil'],
    [/incertitude|^Observation inhabituelle/i,'alerte'],[/^Photos/i,'appareil'],[/^Schéma/i,'crayon'],[/^Légende/i,'liste'],[/^Signature/i,'signature'],
    [/^Boîtier/i,'sonde'],[/^Pompe/i,'pompe'],[/^Poids/i,'balance'],[/capture|pêche/i,'poisson'],[/piézo/i,'puits'],[/ADNe/i,'adn'],
    [/Phytoplancton/i,'microscope'],[/^Chlorophylle/i,'feuille'],
    [/^Observations|^Commentaires|^Notes|^Remarques|^Autres informations|^Motif/i,'note']];
  // Rubriques illustrées : pictogramme devant chaque intitulé, choix sous l'intitulé, sans rond ni case
  const CARTES_ILLUSTREES=['autoCard','missionCard','mediaCard','sampleCard','specificCard','siteCard','obsCard','signCard'];
  function illustrerFiche(){
    [...CARTES_ILLUSTREES,'insituCard'].forEach(id=>{
      const card=$(id);if(!card||card.classList.contains('hide'))return;
      const avecChoix=id!=='insituCard';if(avecChoix)card.classList.add('ficheIllustree');
      card.querySelectorAll('.field > label:not(.radio):not(.check), h3, .sedimentLabel, .gTitre').forEach(l=>{
        if(l.querySelector('.picTitre')||l.closest('#insituCard table'))return;
        const t=(l.textContent||'').trim(),m=TITRES5.find(([re])=>re.test(t));if(!m||!P5[m[1]])return;
        l.insertAdjacentHTML('afterbegin','<span class="guide picTitre">'+pic(P5[m[1]],'picTitreSvg')+'</span>');l.classList.add('avecPicTitre');
      });
      if(!avecChoix)return;
      card.querySelectorAll('label.radio, label.check, .choixRapides .choix:not(.avecPicto)').forEach(l=>{
        if(l.classList.contains('avecPicChoix'))return;
        l.classList.add('avecPicChoix');
        const tx=(l.textContent||'').trim(),k=l.closest('#preleveurs')?'personne':(CHOIX5[tx]||CHOIX5[(l.dataset.v||'').trim()]||(!tx?CHOIX5[(l.querySelector('input')?.value||'').trim()]:null));
        if(!k||!P5[k])return;
        const h='<span class="guide picChoix">'+pic(P5[k],'',k)+'</span>';
        const inp=l.querySelector('input[type=radio],input[type=checkbox]');if(inp)inp.insertAdjacentHTML('afterend',h);else l.insertAdjacentHTML('afterbegin',h);
      });
    });
    unitesInsitu();
  }
  // Mesures in situ : unité affichée dans la case de la valeur (écran seulement, via un attribut)
  function unitesInsitu(){
    document.querySelectorAll('#insituCard .insituTable tr[data-famille]').forEach(tr=>{
      const td=tr.children[2],u=(tr.querySelector('.uniteParam')?.textContent||'').trim();if(!td||td.querySelector('.turbReplicates'))return;
      if(td.dataset.unite!==u)td.dataset.unite=u;
    });
  }

  /* =====================================================================
     7. « Géolocalise-moi » : viseur GPS (balayage pendant la recherche, repère posé et précision une fois la position relevée)
     ===================================================================== */
  function geoViseur(){
    const b=$('geolocateBtn');if(!b)return;
    if(!b.querySelector('.grViseur')){
      b.classList.add('geoViseur');
      b.insertAdjacentHTML('afterbegin','<span class="guide grViseur" aria-hidden="true"><svg viewBox="0 0 80 80">'+
        '<defs><linearGradient id="grDeg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00AC9F" stop-opacity=".0"/><stop offset="1" stop-color="#00AC9F" stop-opacity=".85"/></linearGradient></defs>'+
        '<circle cx="40" cy="40" r="37" class="grFond"/><circle cx="40" cy="40" r="25" class="grAnneau"/><circle cx="40" cy="40" r="13" class="grAnneau"/>'+
        '<path d="M40 5v12M40 63v12M5 40h12M63 40h12" class="grCroix"/>'+
        '<g class="grBalayage"><path d="M40 40V3a37 37 0 0 1 32 18.5z" fill="url(#grDeg)"/></g>'+
        '<circle cx="40" cy="40" r="37" class="grOnde"/>'+
        '<g class="grRepere"><path d="M40 44c-4.5-5.5-9-10-9-14.5a9 9 0 0 1 18 0c0 4.5-4.5 9-9 14.5z"/><circle cx="40" cy="29.5" r="3.2"/></g>'+
        '<circle cx="40" cy="40" r="2.6" class="grCentre"/></svg></span>');
      b.insertAdjacentHTML('beforeend','<span class="guide grEtat"><span class="grBarres" aria-hidden="true"><i></i><i></i><i></i></span><span class="grPrecision"></span></span>');
      const st=$('geoStatut');if(st)new MutationObserver(geoEtat).observe(st,{childList:true,characterData:true,subtree:true});
      b.addEventListener('click',()=>{b.classList.add('cherche');b.classList.remove('fait')});
    }
    geoEtat();
  }
  function geoEtat(){
    const b=$('geolocateBtn');if(!b||!b.querySelector('.grViseur'))return;
    const st=($('geoStatut')?.textContent||'').trim(),sm=b.querySelector('.geoTexte small'),pr=b.querySelector('.grPrecision');
    const xy=!!($('xT')?.value&&$('yT')?.value);
    const cherche=/^Recherche/.test(st),releve=/^Position relevée/.test(st);
    b.classList.toggle('cherche',cherche);b.classList.toggle('fait',!cherche&&(releve||xy));
    let txt='Touchez pour remplir X / Y terrain avec le GPS de l’appareil';
    if(cherche)txt='Recherche des satellites…';
    else if(releve)txt=st.replace(/ · précision.*$/,'')+' — touchez pour actualiser';
    else if(xy)txt='Coordonnées terrain renseignées — touchez pour relever à nouveau';
    if(sm&&sm.textContent!==txt)sm.textContent=txt;
    const m=st.match(/±\s*(\d+)\s*m/),d=m?+m[1]:null;
    b.dataset.qualite=d==null?'':d<=10?'3':d<=30?'2':'1';
    if(pr)pr.textContent=d==null?'':'± '+d+' m';
  }

  /* =====================================================================
     8. Rubrique 2 : le nom de la station en grand sur un paysage de cours d'eau (écran seulement)
     ===================================================================== */
  function paysageStation(){
    const v=document.querySelector('#autoCard .stationVedette');if(!v||v.querySelector('.svPaysage'))return;
    const arbres=(y0,n,graine,c1,c2)=>{let h='';for(let i=0;i<n;i++){const x=i*(1240/n)-20+((i*graine)%23),r=26+((i*7+graine)%18),y=y0-((i*13+graine)%14);
      h+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+(i%3?c1:c2)+'"/>'}return h};
    v.insertAdjacentHTML('afterbegin','<svg class="guide svPaysage" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'+
      '<defs><linearGradient id="svCiel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAF6FB"/><stop offset="1" stop-color="#FBFDFE"/></linearGradient>'+
      '<linearGradient id="svEau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9D8EF"/><stop offset="1" stop-color="#4E9FD6"/></linearGradient></defs>'+
      '<rect width="1200" height="420" fill="url(#svCiel)"/>'+
      '<circle cx="1040" cy="120" r="46" fill="#FFE7A3" opacity=".75"/>'+
      '<path d="M0 250C150 200 300 215 430 235S700 190 860 215 1100 195 1200 225V420H0Z" fill="#CFE6DA"/>'+
      '<path d="M0 275C180 245 330 262 500 270S820 245 1000 262 1150 255 1200 262V420H0Z" fill="#A7D3BD"/>'+
      arbres(300,26,5,'#6DB08E','#5A9F7E')+
      '<rect y="298" width="1200" height="122" fill="#4F9675"/>'+
      arbres(350,20,11,'#3E8565','#4F9675')+
      '<path d="M655 296C690 318 600 332 640 352S820 384 790 420H330C380 392 450 372 520 352S620 316 625 296Z" fill="url(#svEau)"/>'+
      '<g class="svReflets" fill="none" stroke="#fff" stroke-linecap="round" stroke-opacity=".75"><path d="M600 330h34M560 360h52M500 392h70M680 384h44M640 404h60" stroke-width="3"/></g>'+
      '<path d="M0 420V392C120 380 230 400 330 420Z" fill="#3B7A5C"/><path d="M1200 420V386C1080 376 930 398 790 420Z" fill="#3B7A5C"/>'+
      '</svg>');
    v.classList.add('avecPaysage');
  }

  /* =====================================================================
     9. Mesures in situ : bandeau illustré sur toute la largeur, propre à chaque paramètre (écran seulement)
     ===================================================================== */
  const rnd=k=>{const x=Math.sin(k*91.7)*43758.5453;return x-Math.floor(x)};
  const vaguesB=(y,a)=>{let d='M-20 '+y;for(let x=-20;x<1240;x+=80)d+='q20 -'+a+' 40 0t40 0';return '<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'};
  // Éléments communs (viewBox 1200 × 100 ; l'essentiel est dessiné au centre, x 320 → 880, visible sur tablette comme sur téléphone)
  const eau=(y)=>'<path d="M0 '+y+'C150 '+(y-6)+' 300 '+(y+6)+' 450 '+y+'S750 '+(y-6)+' 900 '+y+' 1100 '+(y+5)+' 1200 '+y+'V100H0Z" fill="#4FA3D9" opacity=".3"/>';
  const T='fill="currentColor"',S='fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  const SB='fill="#fff" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  const cl=(a,c)=>a?' class="'+c+'"':''; // classe d'animation, posée seulement dans la version animée du bandeau // trait sur fond blanc (un attribut fill en double rend l'image invalide)
  const thermo=(x,y,h,niv,a,k)=>'<g '+S+' stroke-width="3"><path d="M'+(x-5)+' '+y+'v'+h+'a10 10 0 1 0 10 0v-'+h+'a5 5 0 0 0-10 0z" fill="#fff"/></g><circle cx="'+x+'" cy="'+(y+h+8)+'" r="6" '+T+'/><rect'+cl(a,'mt d'+(k||0))+' x="'+(x-2)+'" y="'+(y+h*(1-niv))+'" width="4" height="'+(h*niv+4)+'" '+T+'/>'+
    [0,1,2,3].map(k=>'<path d="M'+(x+5)+' '+(y+6+k*h/4)+'h5" '+S+' stroke-width="2"/>').join('');
  const nuage=(x,y,k,o,c)=>'<path'+(c||'')+' d="M'+x+' '+y+'a'+12*k+' '+12*k+' 0 0 1 '+22*k+'-6 '+11*k+' '+11*k+' 0 0 1 '+20*k+' 6 '+8*k+' '+8*k+' 0 0 1 0 '+16*k+'h-'+46*k+'a'+8*k+' '+8*k+' 0 0 1 '+4*k+'-16z" fill="#fff" opacity="'+o+'"/>';
  const MOTIFS={
    // pH : l'échelle de 0 à 14, de l'acide (rouge) au basique (violet), et une goutte posée sur la valeur neutre
    ph:a=>{const c=['#D32F2F','#E64A19','#F57C00','#FFA000','#FBC02D','#C0CA33','#7CB342','#43A047','#00897B','#00ACC1','#039BE5','#1E88E5','#3949AB','#5E35B1','#8E24AA'];
      let h='';const x0=420,w=360/15;c.forEach((col,i)=>{h+='<rect x="'+(x0+i*w)+'" y="44" width="'+(w+.5)+'" height="26" fill="'+col+'"/><text x="'+(x0+i*w+w/2)+'" y="62" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">'+i+'</text>'});
      h+='<rect x="'+x0+'" y="44" width="360" height="26" rx="6" fill="none" stroke="#fff" stroke-width="2"/>';
      h+='<text x="'+(x0+4)+'" y="36" font-size="13" font-weight="800" '+T+'>ACIDE</text><text x="600" y="36" text-anchor="middle" font-size="13" font-weight="800" '+T+'>NEUTRE</text><text x="'+(x0+356)+'" y="36" text-anchor="end" font-size="13" font-weight="800" '+T+'>BASIQUE</text>';
      [[110,40],[170,62],[1040,44],[1110,64]].forEach(([x,y],k)=>h+='<path'+cl(a,'fl d'+k)+' d="M'+x+' '+(y-14)+'c-8 11-9 15-9 18a9 9 0 0 0 18 0c0-3-1-7-9-18z" '+T+' opacity=".3"/>');
      // animé : un curseur glisse doucement d'un côté à l'autre de la valeur neutre
      if(a)h+='<path class="ba" d="M600 74l-7 10h14z" '+T+'/>';
      return h},
    // Température de l'eau : thermomètres plongés dans l'eau
    temp:a=>eau(52)+'<path'+cl(a,'fl')+' d="M0 52C150 46 300 58 450 52S750 46 900 52 1100 57 1200 52" '+S+' stroke-width="3" opacity=".6"/>'+
      thermo(440,10,44,.45,a,0)+thermo(600,6,48,.6,a,2)+thermo(760,10,44,.5,a,4)+
      [[120,70],[220,62],[960,68],[1080,62]].map(([x,y],k)=>'<path'+cl(a,'dr d'+k)+' d="M'+x+' '+y+'q12-6 24 0t24 0" '+S+' stroke-width="2.5" opacity=".55"/>').join(''),
    // Température de l'air : thermomètre dehors, soleil, nuages, vent
    air:an=>'<circle cx="420" cy="36" r="18" fill="#FFD54F" opacity=".9"/>'+(an?'<g class="tr">':'')+[0,1,2,3,4,5,6,7].map(k=>{const a=k*Math.PI/4;return '<path d="M'+(420+Math.cos(a)*24)+' '+(36+Math.sin(a)*24)+'L'+(420+Math.cos(a)*31)+' '+(36+Math.sin(a)*31)+'" stroke="#FFB300" stroke-width="3" stroke-linecap="round"/>'}).join('')+(an?'</g>':'')+
      nuage(720,30,1.4,.95,cl(an,'dr d1'))+nuage(200,26,1.1,.85,cl(an,'dr d3'))+nuage(980,34,1.2,.85,cl(an,'dr d5'))+
      thermo(600,8,50,.7,an,2)+'<path'+cl(an,'dr d2')+' d="M480 74q30-8 60 0M660 70q40-10 80 0M820 76q30-8 60 0" '+S+' stroke-width="2.5" opacity=".5"/>'+
      '<path d="M0 84H1200" '+S+' stroke-width="3" opacity=".35"/>',
    // Conductivité : deux électrodes dans l'eau, le courant passe grâce aux ions
    cond:a=>{let h=eau(40)+'<g '+S+' stroke-width="3"><path d="M520 12V30M680 12V30M520 12H580M620 12H680"/><path'+cl(a,'bl')+' d="M592 4l-10 10h10l-8 10 18-14h-10l8-6z" '+T+' stroke="none"/></g>'+
        '<rect x="512" y="30" width="16" height="50" rx="3" '+T+'/><rect x="672" y="30" width="16" height="50" rx="3" '+T+'/>'+
        '<text x="546" y="56" font-size="22" font-weight="800" '+T+'>+</text><text x="636" y="72" font-size="24" font-weight="800" '+T+'>−</text>'+
        '<path'+cl(a,'bl d2')+' d="M548 70h26M566 64l8 6-8 6M652 50h-26M634 44l-8 6 8 6" '+S+' stroke-width="2.5"/>';
      [[180,62,'+'],[260,76,'−'],[360,60,'+'],[840,64,'−'],[930,76,'+'],[1040,60,'−']].forEach(([x,y,t],k)=>h+=(a?'<g class="fl d'+k+'">':'')+'<circle cx="'+x+'" cy="'+y+'" r="10" fill="#fff" opacity=".8"/><text x="'+x+'" y="'+(y+6)+'" text-anchor="middle" font-size="16" font-weight="800" '+T+'>'+t+'</text>'+(a?'</g>':''));
      return h},
    // Salinité : sel versé dans l'eau, ions Na⁺ et Cl⁻ dissous
    sal:a=>{let h=eau(56)+'<g transform="translate(0 10) rotate(25 600 22)">'+(a?'<g class="se">':'')+'<path d="M584 8h32l-4 34h-24z" '+SB+' stroke-width="3"/><path d="M582 8h36v-6h-36z" '+T+'/><circle cx="594" cy="5" r="1.5" fill="#fff"/><circle cx="600" cy="5" r="1.5" fill="#fff"/><circle cx="606" cy="5" r="1.5" fill="#fff"/>'+(a?'</g>':'')+'</g>';
      [[574,44],[566,50],[580,52],[560,40]].forEach(([x,y],k)=>h+='<rect'+cl(a,'to d'+k)+' x="'+x+'" y="'+y+'" width="5" height="5" '+T+'/>');
      [[420,74,'Na⁺'],[500,86,'Cl⁻'],[690,76,'Na⁺'],[780,88,'Cl⁻'],[220,78,'Cl⁻'],[980,78,'Na⁺']].forEach(([x,y,t],k)=>h+='<text'+cl(a,'fl d'+k)+' x="'+x+'" y="'+y+'" text-anchor="middle" font-size="15" font-weight="800" '+T+' opacity=".8">'+t+'</text>');
      return h},
    // Oxygène dissous : molécules d'O₂ et bulles dans l'eau
    o2:a=>{let h=eau(30)+'<g class="insBulles">';
      [[420,58],[540,46],[660,64],[780,50],[260,62],[940,60]].forEach(([x,y],k)=>h+='<g'+cl(a,'fl d'+k)+' opacity="'+(k<4?1:.6)+'"><circle cx="'+(x-8)+'" cy="'+y+'" r="11" '+SB+' stroke-width="2.5"/><circle cx="'+(x+8)+'" cy="'+y+'" r="11" '+SB+' stroke-width="2.5"/><text x="'+(x-8)+'" y="'+(y+5)+'" text-anchor="middle" font-size="12" font-weight="800" '+T+'>O</text><text x="'+(x+8)+'" y="'+(y+5)+'" text-anchor="middle" font-size="12" font-weight="800" '+T+'>O</text></g>');
      for(let i=0;i<16;i++){const x=40+i*75+rnd(i)*30,y=40+rnd(i+11)*44,r=2.5+rnd(i+6)*4;h+='<circle'+cl(a,'mo d'+(i%6))+' cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="#fff" stroke-width="2"/>'}
      return h+'</g>'},
    // Saturation en oxygène : jauge 0 → 100 % au-dessus de l'eau oxygénée
    o2b:a=>{let h=eau(52)+'<rect x="360" y="14" width="480" height="18" rx="9" fill="#fff"/><rect'+cl(a,'ja')+' x="360" y="14" width="370" height="18" rx="9" '+T+' opacity=".75"/><rect x="360" y="14" width="480" height="18" rx="9" '+S+' stroke-width="2"/>'+
        '<text x="360" y="46" font-size="12" font-weight="700" '+T+'>0 %</text><text x="600" y="46" text-anchor="middle" font-size="12" font-weight="700" '+T+'>50 %</text><text x="840" y="46" text-anchor="end" font-size="12" font-weight="700" '+T+'>100 %</text>'+
        '<text x="740" y="28" font-size="13" font-weight="800" fill="#fff">O₂</text><g class="insBulles">';
      for(let i=0;i<24;i++){const x=20+i*50+rnd(i+3)*24,y=62+rnd(i+20)*26,r=2.5+rnd(i+9)*5;h+='<circle'+cl(a,'mo d'+(i%6))+' cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="#fff" stroke-width="2"/>'}
      return h+'</g>'},
    // Turbidité : faisceau lumineux diffusé par les particules en suspension, eau de plus en plus trouble
    turb:a=>{let h='<defs><linearGradient id="insTurb" x1="0" x2="1"><stop offset="0" stop-color="#CFE3EE"/><stop offset="1" stop-color="#9C8463"/></linearGradient></defs><rect y="20" width="1200" height="80" fill="url(#insTurb)" opacity=".55"/>'+
        '<path'+cl(a,'lu')+' d="M360 46L860 36V66L360 58Z" fill="#FFF3B0" opacity=".85"/><circle cx="350" cy="52" r="14" fill="#FFD54F"/><circle cx="350" cy="52" r="14" '+S+' stroke-width="2.5"/>'+
        '<rect x="862" y="36" width="14" height="30" rx="3" '+T+'/>';
      // animé : les particules en suspension dérivent doucement, en trois groupes décalés
      const pt=[[],[],[]],tous=[];for(let i=0;i<60;i++){const x=rnd(i)*1200,y=24+rnd(i+30)*64,c='<circle cx="'+x.toFixed(0)+'" cy="'+y.toFixed(0)+'" r="'+(1.5+2.5*x/1200).toFixed(1)+'" '+T+' opacity="'+(.25+.5*x/1200).toFixed(2)+'"/>';pt[i%3].push(c);tous.push(c)}
      h+=a?pt.map((g,k)=>'<g class="dr d'+(k*2)+'">'+g.join('')+'</g>').join(''):tous.join('');
      [[480,50],[600,44],[720,58]].forEach(([x,y])=>h+='<circle cx="'+x+'" cy="'+y+'" r="3.5" '+T+'/><path d="M'+x+' '+y+'l-10-16M'+x+' '+y+'l12-14M'+x+' '+y+'l8 16" stroke="#FFC107" stroke-width="2" stroke-linecap="round"/>');
      return h}
  };
  const PARAM_MOTIF={iv_ph:'ph',iv_temp:'temp',iv_air:'air',iv_cond:'cond',iv_sal:'sal',iv_o2mg:'o2',iv_o2pc:'o2b',iv_turb_1:'turb'};
  // Le bandeau est posé en image de fond de la carte du paramètre : il défile avec elle, suit ses coins arrondis
  // et ne peut chevaucher aucun autre élément (un calque superposé se décalait pendant l'animation d'apparition).
  /* Version animée (paramètre sélectionné) : boucles douces qui se raccordent sans à-coup — va-et-vient
     ralenti aux extrémités, bulles et grains qui apparaissent et s'effacent, soleil qui tourne lentement. */
  const ANIM_BANDE='<style>*{transform-box:fill-box}'+
    '.fl{animation:fl 2.6s ease-in-out infinite alternate}@keyframes fl{from{transform:translateY(2px)}to{transform:translateY(-3px)}}'+
    '.dr{animation:dr 5s ease-in-out infinite alternate}@keyframes dr{from{transform:translateX(-9px)}to{transform:translateX(9px)}}'+
    '.mt{transform-origin:50% 100%;animation:mt 3.2s ease-in-out infinite alternate}@keyframes mt{from{transform:scaleY(.78)}to{transform:scaleY(1.06)}}'+
    '.tr{transform-origin:50% 50%;animation:tr 26s linear infinite}@keyframes tr{to{transform:rotate(360deg)}}'+
    '.mo{animation:mo 3.4s ease-in infinite}@keyframes mo{0%{transform:translateY(6px);opacity:0}20%{opacity:1}80%{opacity:1}100%{transform:translateY(-22px);opacity:0}}'+
    '.to{animation:to 1.9s ease-in infinite}@keyframes to{0%{transform:translateY(-8px);opacity:0}25%{opacity:1}100%{transform:translateY(18px);opacity:0}}'+
    '.bl{animation:bl 1.8s ease-in-out infinite alternate}@keyframes bl{from{opacity:1}to{opacity:.35}}'+
    '.lu{animation:lu 2.6s ease-in-out infinite alternate}@keyframes lu{from{opacity:.95}to{opacity:.55}}'+
    '.ja{transform-origin:0 50%;animation:ja 3.6s ease-in-out infinite alternate}@keyframes ja{from{transform:scaleX(.9)}to{transform:scaleX(1.04)}}'+
    '.ba{animation:ba 3.4s ease-in-out infinite alternate}@keyframes ba{from{transform:translateX(-60px)}to{transform:translateX(60px)}}'+
    '.se{transform-origin:50% 0;animation:se 1.9s ease-in-out infinite alternate}@keyframes se{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}'+
    '.d1{animation-delay:-.6s}.d2{animation-delay:-1.2s}.d3{animation-delay:-1.8s}.d4{animation-delay:-2.4s}.d5{animation-delay:-3s}</style>';
  const svgBande=(motif,ic,trait,fond,anim)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 100" preserveAspectRatio="xMidYMid slice" font-family="Barlow,Arial,sans-serif" color="'+ic+'">'+
    (anim?ANIM_BANDE:'')+'<rect width="1200" height="100" fill="'+(trait||ic)+'" opacity=".28"/>'+MOTIFS[motif](!!anim)+
    (fond?'<path d="M0 100V88C200 76 400 98 600 88S1000 76 1200 88V100Z" fill="'+fond+'"/>':'')+'</svg>';
  const urlSvg=svg=>'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  const EL_MOTIF={el_temp_surf:'temp',el_ph_surf:'ph',el_sal_surf:'sal',el_condus_surf:'cond',el_o2mg_surf:'o2',el_o2pc_surf:'o2b',el_turb_surf_1:'turb'};
  function bandesParametres(){
    document.querySelectorAll('#insituCard .insituTable tr[data-famille]').forEach(tr=>{
      const id=Object.keys(PARAM_MOTIF).find(k=>tr.querySelector('#'+k));if(!id)return;
      const cs=getComputedStyle(tr),v=n=>cs.getPropertyValue(n).trim();
      const ic=v('--fam-ic'),trait=v('--fam-trait'),fond=v('--fam-fond');if(!ic||!fond)return;
      const cle=id+ic+fond;if(tr.dataset.bande===cle&&tr._bandes)return;
      tr._bandes=[urlSvg(svgBande(PARAM_MOTIF[id],ic,trait,fond)),urlSvg(svgBande(PARAM_MOTIF[id],ic,trait,fond,true))];
      tr.style.setProperty('background-image',tr._bandes[0],'important');
      tr.dataset.bande=cle;tr.dataset.anime='';tr.classList.add('avecBande');
    });
    // EL - Suivi littoral : tableau à colonnes (surface / intermédiaire / fond) → une ligne-bandeau sur toute la largeur
    // au-dessus de chaque paramètre. Masquée par défaut (style en ligne) et affichée seulement par fiche-guidage.css,
    // pour que la fiche imprimée, qui ne lit que les lignes visibles, ne la voie jamais.
    document.querySelectorAll('#insituCard .elTable tbody tr[data-famille]').forEach(tr=>{
      const id=Object.keys(EL_MOTIF).find(k=>tr.querySelector('#'+k));if(!id)return;
      const prec=tr.previousElementSibling;if(prec&&prec.classList.contains('elBande'))return;
      const cs=getComputedStyle(tr),v=n=>cs.getPropertyValue(n).trim();
      const ic=v('--fam-ic'),trait=v('--fam-trait');if(!ic)return;
      const b=document.createElement('tr');b.className='guide elBande';b.style.display='none';b.setAttribute('aria-hidden','true');
      const td=document.createElement('td');td.colSpan=tr.cells.length||5;
      b._bandes=[urlSvg(svgBande(EL_MOTIF[id],ic,trait,'')),urlSvg(svgBande(EL_MOTIF[id],ic,trait,'',true))];b._ligne=tr;b.dataset.anime='';
      td.style.backgroundImage=b._bandes[0];b.appendChild(td);tr.before(b);
    });
    majBandes();
  }
  /* Paramètre sélectionné → son dessin s'anime en boucle : mode de mesure choisi (in-situ, seau…), ou, sans mode,
     une valeur saisie ; et toujours pendant la saisie dans sa ligne. Rien ne bouge si l'appareil demande moins d'animations. */
  function majBandes(){
    const ae=document.activeElement,ok=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dedans=tr=>!!ae&&ae!==document.body&&tr.contains(ae);
    const rempli=tr=>[...tr.querySelectorAll('input:is([type=number],[type=text],:not([type]))')].some(e=>String(e.value||'').trim()!=='');
    const choisi=tr=>{const m=tr.querySelector('select[id^="imode_"]');return m?(!!m.value&&m.value!=='non mesuré'):rempli(tr)};
    const poser=(el,cible,actif)=>{if(!el._bandes)return;const v=actif?'1':'';if(el.dataset.anime===v)return;el.dataset.anime=v;cible.style.setProperty('background-image',el._bandes[actif?1:0],'important')};
    document.querySelectorAll('#insituCard .insituTable tr.avecBande').forEach(tr=>poser(tr,tr,ok&&(dedans(tr)||choisi(tr))));
    document.querySelectorAll('#insituCard .elBande').forEach(b=>{const tr=b._ligne;if(tr&&b.firstElementChild)poser(b,b.firstElementChild,ok&&(dedans(tr)||rempli(tr)))});
  }
  ['focusin','focusout','change','input','click'].forEach(t=>document.addEventListener(t,e=>{if(e.target?.closest?.('#insituCard'))requestAnimationFrame(majBandes)},true));

  /* =====================================================================
     10. Filet discret entre chaque groupe (intitulé + sa saisie) : la première rangée de chaque carte n'en a pas
     ===================================================================== */
  function filetsGroupes(){
    for(const id of ['missionCard','mediaCard','sampleCard','specificCard','siteCard','obsCard','signCard']){
      const c=document.getElementById(id);if(!c||!c.getClientRects().length)continue;
      const f=[...c.querySelectorAll('.field')].filter(x=>!x.closest('.sedimentPanel,.field .field')&&x.getClientRects().length);
      if(!f.length)continue;
      const haut=Math.min(...f.map(x=>Math.round(x.getBoundingClientRect().top)));
      f.forEach(x=>{x.classList.add('avecFilet');x.classList.toggle('premierRang',Math.round(x.getBoundingClientRect().top)<=haut+4)});
    }
  }

  /* =====================================================================
     11. Réseau / marché : une illustration animée en boucle par réseau sur son bouton (écran seulement ; la fiche imprimée ne lit pas ces boutons)
     ===================================================================== */
  const RL='fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const RESEAU_PIC={
    // RCO : cours d'eau suivi car à risque de ne pas atteindre le bon état (DCE) : échelle d'état, curseur en deçà de l'objectif, alerte
    RCO:'<path d="M5 9h7.6v6H5z" fill="#1E88E5" stroke="none"/><path d="M12.6 9h7.6v6h-7.6z" fill="#43A047" stroke="none"/><path d="M20.2 9h7.6v6h-7.6z" fill="#FDD835" stroke="none"/><path d="M27.8 9h7.6v6h-7.6z" fill="#FB8C00" stroke="none"/><path d="M35.4 9H43v6h-7.6z" fill="#E53935" stroke="none"/>'+
      '<rect x="5" y="9" width="38" height="6" rx="1.5" '+RL+' stroke-width="1.8"/>'+
      '<path d="M16.4 6v12" '+RL+' stroke-width="1.6" stroke-dasharray="2 2"/><path d="M16.4 4.5l3.5 1.5-3.5 1.5" fill="#43A047" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'+
      '<path class="rCurseur" d="M31.6 17l-3 4h6z" fill="currentColor"/>'+
      '<path class="rEau" d="M3 33c4-2.5 8-2.5 12 0s8 2.5 12 0 8-2.5 12 0 4 2.5 6 1.5V45H3z" fill="#4FA3D9" fill-opacity=".45" stroke="none"/>'+
      '<path d="M3 33c4-2.5 8-2.5 12 0s8 2.5 12 0 8-2.5 12 0 4 2.5 6 1.5" '+RL+'/>'+
      '<path class="rCourantH" d="M16 39h9m-3-3 3 3-3 3" '+RL+' stroke-width="1.8"/>'+
      '<g class="rAlerte"><path d="M11 18.5l6.2 10.8H4.8z" fill="#FFB300" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M11 22.5v3M11 27.4v.1" '+RL+' stroke="#3a2a00" stroke-width="1.8"/></g>',
    // BIO : poisson, plante aquatique et petites bêtes de l'eau
    BIO:'<path d="M3 45.5c6-1.5 12 0 18-.6s10-1 16 0 6 .6 8 .3" '+RL+' opacity=".45"/>'+
      // diatomée (navicule) : frustule allongé doré, raphé et stries
      '<g class="rDiatomee"><path d="M24 8.5c3.5-3.6 12.5-3.6 16 0-3.5 3.6-12.5 3.6-16 0z" fill="#D4AF37" fill-opacity=".85" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M27 8.5h10" '+RL+' stroke-width="1.2"/><path d="M28.5 6.6v.9M31 6.1v1.2M33.5 6.1v1.2M36 6.6v.9M28.5 9.5v.9M31 9.2v1.2M33.5 9.2v1.2M36 9.5v.9" '+RL+' stroke-width=".9" opacity=".7"/></g>'+
      // crevette : corps recourbé en anneaux, éventail de la queue, pattes et longues antennes
      '<g class="rCrevette"><path d="M7.5 43.5c-2-4.5.5-9.5 6-10.5 4.5-.8 8.5 1 10 4.3l-3.6 1.6c-1.2-2-3.6-3-6.2-2.5-3 .6-4.6 3.3-3.6 6.4z" fill="#FF8A80" fill-opacity=".7" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'+
        '<path d="M12.6 35.4l1.3 2.8M16.4 34.4l.6 3M20 35.1l-.6 2.9" '+RL+' stroke-width="1.1"/>'+
        '<path class="rQueue" d="M8.2 43.2l-3.7 1.1M8.2 43.2l-1.9 3M8.2 43.2l1 3.2" '+RL+' stroke-width="1.5"/>'+
        '<path d="M15 39.5l-.6 2.8M17.6 39l.2 2.8M20.2 38.6l.9 2.6" '+RL+' stroke-width="1.1"/>'+
        '<circle cx="21.4" cy="35.2" r="1" fill="currentColor"/>'+
        '<path class="rAntennes" d="M23.4 37.2c3-3.8 7-5.2 11-4.6M23.2 37.7c3.6-1.6 7.4-1.2 10.5.8" '+RL+' stroke-width="1.1"/></g>'+
      '<g class="rPoisson"><path d="M6 19.5c5-7 16-8 22 0-6 8-17 7-22 0z" fill="#FFB74D" fill-opacity=".55" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M28 19.5l7-5v10z" fill="#FFB74D" fill-opacity=".55" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="18" r="1.4" fill="currentColor"/><path d="M18 15c1.5 2.5 1.5 6.5 0 9" '+RL+' stroke-width="1.5"/></g>'+
      '<g class="rAlgue"><path d="M42 44c-3-6 3-9 0-15s2-9 0-13" '+RL+'/><path d="M42 33c2-1 3.5-1 4 0M42 23c-1.5-1-3-1-3.5 0" '+RL+' stroke-width="1.6"/></g>'+
      '<circle class="rBulle" cx="4" cy="12" r="1.8" '+RL+' stroke-width="1.5"/><circle class="rBulle b2" cx="8" cy="6.5" r="1.3" '+RL+' stroke-width="1.5"/>',
    // ESO : couches du sol, nappe d'eau souterraine et piézomètre qui y descend
    ESO:'<path d="M3 15c8-3 14 1 21-1s14-3 21 0" '+RL+'/>'+
      '<path d="M3 24h42M3 31h42" '+RL+' stroke-width="1.4" stroke-dasharray="2 4" opacity=".6"/>'+
      '<path class="rNappe" d="M3 36h42v9H3z" fill="#4FA3D9" fill-opacity=".5" stroke="none"/>'+
      '<path class="rVague" d="M3 36c5-1.5 9 1.5 14 0s9-1.5 14 0 9 1.5 14 0" '+RL+' stroke="#4FA3D9"/>'+
      '<path d="M21 6h6v37h-6z" fill="#fff" fill-opacity=".9" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'+
      '<path class="rNiveau" d="M22.5 37h3v5h-3z" fill="#4FA3D9" stroke="none"/><path d="M19 6h10" '+RL+'/>'+
      '<path class="rSonde" d="M24 9v14" '+RL+' stroke-width="1.5"/>',
    // Chimie ESC : cours d'eau entre ses berges, une fiole d'analyse plongée près de la rive
    Chimie:'<path d="M3 17c5-4 9-5 14-2s8 2 12-1 10-3 16 1" '+RL+' opacity=".5"/>'+
      '<path class="rEau" d="M21 17C17 25 25 29 15 37S7 44 5 46H43C38 44 31 41 29 36S27 24 27 17z" fill="#4FA3D9" fill-opacity=".45" stroke="none"/>'+
      '<path d="M21 17C17 25 25 29 15 37S7 44 5 46M27 17C27 24 26 30 29 36S38 44 43 46" '+RL+'/>'+
      '<path class="rCourant" d="M21 25l2.5 2.5 2.5-2.5M18 37l3 3 3-3" '+RL+' stroke-width="1.8"/>'+
      '<g class="rArbre"><path d="M8 32v-5" '+RL+'/><circle cx="8" cy="23" r="4" fill="#5DB27A" fill-opacity=".75" stroke="currentColor" stroke-width="1.8"/></g>'+
      '<g class="rFiole"><path d="M39 20.5l-4.2 7.6a1.4 1.4 0 0 0 1.2 2.1h8a1.4 1.4 0 0 0 1.2-2.1l-4.2-7.6v-4.5h-2zM38 16h4" fill="#fff" fill-opacity=".9" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M36.6 25.5h6.8l1.6 2.9a.9.9 0 0 1-.8 1.3h-8.4a.9.9 0 0 1-.8-1.3z" fill="#4FE0D3" stroke="none"/><circle class="rBulle" cx="39.4" cy="27.4" r=".9" fill="currentColor"/><circle class="rBulle b2" cx="41.2" cy="28.2" r=".7" fill="currentColor"/></g>',
    // EL : littoral, soleil, mer et plage
    EL:'<g class="rSoleil"><circle cx="35" cy="13" r="5" fill="#FFD54F" stroke="currentColor" stroke-width="1.8"/><path d="M35 3.5v2M35 20.5v2M25.5 13h2M42.5 13h2M28.3 6.3l1.4 1.4M40.3 18.3l1.4 1.4M28.3 19.7l1.4-1.4M40.3 7.7l1.4-1.4" '+RL+' stroke-width="1.6"/></g>'+
      '<path d="M3 37c10-2 18 1 27 6 6 3 11 3 15 2v2H3z" fill="#E8C987" fill-opacity=".75" stroke="none"/>'+
      '<path class="rMer" d="M3 26c3-2 6-2 9 0s6 2 9 0 6-2 9 0 6 2 9 0 4-1.5 6-.5V35c-4 1-8 1-12-1-9-3-18-3-30 0z" fill="#4FA3D9" fill-opacity=".45" stroke="none"/>'+
      '<path class="rVague" d="M3 26c3-2 6-2 9 0s6 2 9 0 6-2 9 0 6 2 9 0 4-1.5 6-.5" '+RL+'/>'+
      '<path d="M3 37c10-2 18 1 27 6 6 3 11 3 15 2" '+RL+'/>'
  };
  function illustrerReseaux(){
    document.querySelectorAll('#networks .chip').forEach(c=>{
      const n=c.dataset.n;if(!RESEAU_PIC[n]||c.querySelector('.picReseau'))return;
      const nom=c.textContent.trim();
      c.innerHTML='<svg class="guide picReseau" data-r="'+n+'" viewBox="0 0 48 48" aria-hidden="true">'+RESEAU_PIC[n]+'</svg><span class="nomReseau">'+nom+'</span>';
      c.classList.add('avecPicReseau');
    });
  }

  /* Campagne / session rattachée au réseau choisi : la tuile du réseau se prolonge en onglet jusqu'au cadre de ses
     campagnes, placé juste dessous (écran seulement ; la fiche imprimée ne lit que les valeurs) */
  function relierCampagnes(){
    const net=$('networks'),sw=$('sessionWrap');if(!net||!sw)return;
    const champ=net.closest('.field');if(!champ)return;
    const tuiles=[...net.querySelectorAll('.chip')],i=tuiles.findIndex(c=>c.classList.contains('sel'));
    const actif=i>=0&&!sw.classList.contains('hide');
    champ.classList.toggle('reseauRelie',actif);sw.classList.toggle('campagneReliee',actif);
    if(!actif){placerOnglet(-1,0,false);return}
    if(champ.nextElementSibling!==sw)champ.after(sw);
    sw.dataset.col=String(i);sw.dataset.dernier=i===tuiles.length-1?'1':'';
    const lab=sw.querySelector(':scope>label');
    if(lab){let r=lab.querySelector('.labReseau');if(!r){r=document.createElement('span');r.className='guide labReseau';lab.appendChild(r)}
      const nom=' '+(tuiles[i].querySelector('.nomReseau')?.textContent||tuiles[i].textContent||'').trim().replace(/\s*—.*$/,'');if(r.textContent!==nom)r.textContent=nom}
  }
  /* Onglet du réseau choisi : une seule pièce bleue aux coins arrondis, qui glisse de gauche à droite d'une tuile à
     l'autre et se raccorde au cadre des campagnes par deux congés ; le contenu du cadre glisse dans le même sens.
     Interruptible : un nouveau choix repart de la position affichée. */
  const EASE_ONGLET='cubic-bezier(.32,.72,0,1)';
  function ongletReseau(){
    const net=$('networks');if(!net)return null;
    let o=net.querySelector(':scope>.ongletReseau');
    if(!o){o=document.createElement('span');o.className='guide ongletReseau';o.setAttribute('aria-hidden','true');net.prepend(o);
      if(window.ResizeObserver){const ro=new ResizeObserver(()=>placerOnglet(-1,0,false));ro.observe(net)}}
    return o;
  }
  function placerOnglet(avantIdx,avantX,anime){
    const net=$('networks'),sw=$('sessionWrap'),o=ongletReseau();if(!o||!sw)return;
    const tuiles=[...net.querySelectorAll('.chip')],i=tuiles.findIndex(c=>c.classList.contains('sel'));
    const actif=i>=0&&sw.classList.contains('campagneReliee');
    o.classList.toggle('on',actif);if(!actif)return;
    const t=tuiles[i],gap=sw.getBoundingClientRect().top-t.getBoundingClientRect().bottom;
    o.style.left=t.offsetLeft+'px';o.style.top=t.offsetTop+'px';o.style.width=t.offsetWidth+'px';o.style.height=(t.offsetHeight+Math.max(0,gap)+1)+'px';
    o.dataset.bord=i===0?'g':i===tuiles.length-1?'d':'';
    if(!anime)return;
    const doux=matchMedia('(prefers-reduced-motion:reduce)').matches||document.body.classList.contains('sans-animations');
    o._anim?.cancel();
    if(doux)return;
    if(avantIdx<0){o._anim=o.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});return}
    const dx=avantX-t.offsetLeft;if(Math.abs(dx)<1)return;
    o._anim=o.animate([{transform:`translateX(${dx}px)`},{transform:'none'}],{duration:460,easing:EASE_ONGLET});
  }
  function positionOnglet(){
    const o=$('networks')?.querySelector(':scope>.ongletReseau');if(!o||!o.classList.contains('on'))return null;
    const n=$('networks').getBoundingClientRect(),r=o.getBoundingClientRect();return r.left-n.left;
  }
  function animerPassage(avantIdx,avantX,avantH){
    const sw=$('sessionWrap'),net=$('networks');if(!sw||!net||!sw.animate)return;
    placerOnglet(avantX==null?-1:avantIdx,avantX,true);
    if(!sw.classList.contains('campagneReliee'))return;
    const tuiles=[...net.querySelectorAll('.chip')],i=tuiles.findIndex(c=>c.classList.contains('sel'));
    if(i<0||avantIdx===i)return;
    const doux=matchMedia('(prefers-reduced-motion:reduce)').matches||document.body.classList.contains('sans-animations');
    (sw._anims||[]).forEach(a=>a.cancel());const anims=[];sw._anims=anims;
    clearTimeout(sw._tAnim);sw._obsAnim?.disconnect();
    let fait=false;
    const contenu=()=>{
      if(fait)return;fait=true;sw._obsAnim?.disconnect();clearTimeout(sw._tAnim);
      if(avantIdx<0||avantX==null){
        anims.push(sw.animate(doux?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:doux?160:320,easing:EASE_ONGLET}));
        return;
      }
      const sens=i>avantIdx?1:-1;
      [...sw.children].forEach(el=>anims.push(el.animate(doux?[{opacity:0},{opacity:1}]:[{opacity:0,transform:`translateX(${-sens*48}px)`},{opacity:1,transform:'none'}],{duration:doux?160:460,easing:EASE_ONGLET})));
      const h=sw.offsetHeight;
      if(!doux&&avantH&&Math.abs(avantH-h)>2)anims.push(sw.animate([{height:avantH+'px'},{height:h+'px'}],{duration:460,easing:EASE_ONGLET}));
    };
    const box=$('session')?._sess;
    if(box&&box.isConnected&&box._sig===[...$('session').options].filter(o=>o.value).map(o=>o.value).join('\u0002'))contenu();
    else{sw._obsAnim=new MutationObserver(()=>{if(sw.querySelector('.sessionsBoutons'))contenu()});sw._obsAnim.observe(sw,{childList:true});sw._tAnim=setTimeout(contenu,150)}
  }
  if(typeof window.selectNetwork==='function'){const avant=window.selectNetwork;window.selectNetwork=function(){
    const sw=$('sessionWrap'),net=$('networks'),relie=!!sw?.classList.contains('campagneReliee')&&!sw.classList.contains('hide');
    const avantIdx=relie?[...(net?.querySelectorAll('.chip')||[])].findIndex(c=>c.classList.contains('sel')):-1;
    const avantX=relie?positionOnglet():null,avantH=relie?sw.offsetHeight:0;
    const r=avant.apply(this,arguments);try{illustrerReseaux();relierCampagnes();animerPassage(avantIdx,avantX,avantH)}catch(e){}return r}}

  /* ---------- Relais commun ---------- */
  function cycle(){preparerChamps();appliquerEtapes();brancherEnregistrement();dessinerT();planPhotos();illustrerFiche();geoViseur();paysageStation();bandesParametres();filetsGroupes();illustrerReseaux();relierCampagnes()}
  setInterval(cycle,1500);
  document.addEventListener('DOMContentLoaded',cycle);
  document.addEventListener('change',()=>setTimeout(cycle,60),true);
  document.addEventListener('click',e=>{if(e.target.closest?.('.tab,#networks,.chip,#draftRestoreBtn,.listcard button'))setTimeout(cycle,80)},true);
  window.saisiePlus={fermerPave:fermer,ecranFin,releverMesures,lireTournee,ecrireTournee,prochaineStation,ouvrirStation,surFiche:()=>dessinerT(true)};
})();
