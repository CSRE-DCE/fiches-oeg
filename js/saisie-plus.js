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

  /* ---------- Relais commun ---------- */
  function cycle(){preparerChamps()}
  setInterval(cycle,1500);
  document.addEventListener('DOMContentLoaded',cycle);
  window.saisiePlus={fermerPave:fermer};
})();
