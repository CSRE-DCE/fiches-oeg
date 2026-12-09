/* Animations de l'interface (écran seulement) : onde au point d'appui sur les boutons, onglets et choix.
 * Le reste (entrée des cartes, survol, choix validé, notifications) est en CSS dans charte-oeg.css.
 * Rien ne bouge si l'appareil demande moins d'animations (prefers-reduced-motion). */
(function(){
  const reduit=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  const CIBLES='.btn,.chip,.tabs button,.choixRapides .choix,.backupPill,.photoGroup .btn';
  document.addEventListener('pointerdown',e=>{
    if(reduit.matches||e.button>0)return;
    const b=e.target.closest&&e.target.closest(CIBLES);if(!b||b.disabled)return;
    const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2;
    const o=document.createElement('span');o.className='onde';o.setAttribute('aria-hidden','true');
    o.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
    b.appendChild(o);setTimeout(()=>o.remove(),650);
  },{passive:true});
})();
