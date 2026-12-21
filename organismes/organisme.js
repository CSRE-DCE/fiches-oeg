/* Une application par organisme — habillage de l'appli commune aux couleurs d'un prestataire.
 *
 * L'application reste unique (mêmes fiches, contrôles, CRT, synchronisation) ; seul l'habillage écran change.
 * Chaque organisme a son dossier organismes/<code>/ (charte fournie par le prestataire) :
 *   theme.css         couleurs, polices… (écran seulement)
 *   organisme.json    nom, titres, organisme proposé par défaut dans la fiche
 *   logo.png          logo de l'en-tête (facultatif : à défaut, celui de l'OEG)
 *   manifest.json     appli installée (nom, couleurs, adresse de départ)
 *   index.html        adresse à donner aux agents : elle ouvre l'appli avec cet habillage
 *
 * Sans organisme choisi, ce fichier ne fait rien : l'application OEG est inchangée.
 * ?org=<code> choisit l'organisme (mémorisé sur la tablette) ; ?org=oeg revient à l'application OEG.
 * La fiche imprimée et le CRT gardent la charte OEG (documents du maître d'ouvrage).
 */
(function(){
  const ORGANISMES=['hydreco','nbc','dgtm']; // un dossier organismes/<code>/ par organisme
  const KEY='oeg_organisme';
  let org=null;
  try{
    const q=new URLSearchParams(location.search).get('org');
    if(q==='oeg')localStorage.removeItem(KEY);
    else if(q&&ORGANISMES.includes(q))localStorage.setItem(KEY,q);
    org=localStorage.getItem(KEY);
  }catch(e){}
  if(!org||!ORGANISMES.includes(org))return;
  const base='organismes/'+org+'/';
  document.documentElement.dataset.organisme=org;
  // Charte du prestataire, chargée après celles de l'appli (elle les surcharge)
  const css=document.createElement('link');css.rel='stylesheet';css.href=base+'theme.css';css.media='screen';
  document.head.appendChild(css);
  const man=document.querySelector('link[rel="manifest"]');if(man)man.href=base+'manifest.json';
  const apply=cfg=>{
    window.OEG_ORGANISME={code:org,...cfg};
    if(cfg.titre)document.title=cfg.titre;
    const logo=document.querySelector('.top .logo');
    if(logo){const img=new Image();img.onload=()=>{logo.src=img.src;logo.alt=cfg.nom||org};img.src=base+'logo.png'}
    const suite=document.querySelector('.top .h1Suite');if(suite&&cfg.nom)suite.textContent=' — '+cfg.nom;
    // Organisme préleveur proposé par défaut dans une nouvelle fiche (laissé libre)
    if(cfg.organismeFiche){
      const fill=()=>{const s=document.getElementById('org'),st=typeof state!=='undefined'?state:{};
        if(s&&!st.editing&&!(st.preleveurs||[]).length&&s.value!==cfg.organismeFiche&&[...s.options].some(o=>o.value===cfg.organismeFiche)){s.value=cfg.organismeFiche;s.dispatchEvent(new Event('change',{bubbles:true}))}};
      document.addEventListener('change',e=>{if(e.target&&e.target.id==='station')setTimeout(fill,50)});
    }
  };
  const go=()=>fetch(base+'organisme.json').then(r=>r.ok?r.json():{}).catch(()=>({})).then(apply);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
