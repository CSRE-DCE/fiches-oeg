/* Onglet « Réglages » : préférences de l'application, enregistrées sur cet appareil (custom.reglages, avec
 * les opérateurs et équipements : repris dans la sauvegarde JSON).
 *   - logo de l'en-tête de l'application ;
 *   - logo des documents (fiche imprimée et CRT) ;
 *   - animations et motif de fond.
 * Pour ajouter un réglage : une entrée dans REGLAGES_CASES (case à cocher) ou un bloc dans render(), puis son
 * effet dans appliquer().
 */
(function(){
  const LOGO_ENTETE='img/logo-oeg-20ans-fond-clair.png';
  const LOGO_DOCS='img/logo-oeg.png';
  const MAX_PX=600; // logo ramené à 600 px au plus : quelques dizaines de Ko dans le stockage
  const $=id=>document.getElementById(id);
  const reg=()=>{if(typeof custom==='undefined')return {};custom.reglages=custom.reglages||{};return custom.reglages};
  const enregistrer=()=>{try{saveLS(LSC,custom)}catch(e){}};
  const dire=t=>{if(typeof toast==='function')toast(t)};

  // Cases à cocher : clé, libellé, aide, valeur par défaut
  const REGLAGES_CASES=[
    ['animations','Animations de l’interface','Mouvements au toucher, au survol et à l’apparition des éléments. Les décocher rend l’appli plus sobre (et économise un peu la batterie).',true],
    ['motifFond','Motif de gouttes en arrière-plan','Fond de l’application décoré du motif de gouttes OEG.',true],
    ['paveNumerique','Pavé numérique pour les mesures in situ','Sur écran tactile, un grand pavé de chiffres s’ouvre à la place du clavier de la tablette ; « Suivant » passe à la mesure suivante.',true],
    ['etapeParEtape','Fiche étape par étape','Un chapitre de la fiche à la fois, avec une barre de progression ; on passe au suivant d’un glissement du doigt. Décoché : toute la fiche sur une page.',false]
  ];
  // Lecture / écriture d'un réglage à case à cocher depuis le reste de l'appli (js/saisie-plus.js)
  window.oegReglage=function(k,v){
    const d=REGLAGES_CASES.find(c=>c[0]===k),r=reg();
    if(v===undefined)return k in r?r[k]:(d?d[3]:undefined);
    r[k]=v;enregistrer();appliquer();if(typeof render==='function')try{render()}catch(e){}return v;
  };

  // Logo des documents, lu par js/fiche-print.js et js/crt-access.js (null : logo d'origine)
  window.oegLogoDocs=()=>reg().logoDocs||null;

  function appliquer(){
    const r=reg();
    const img=document.querySelector('.top img.logo');if(img)img.src=r.logoEntete||LOGO_ENTETE;
    const ph=document.querySelector('#printHeader img');if(ph)ph.src=r.logoDocs||LOGO_DOCS;
    REGLAGES_CASES.forEach(([k,,,def])=>document.body.classList.toggle('sans-'+k,(k in r?r[k]:def)===false));
  }

  // Image choisie → PNG réduit (transparence conservée)
  function lireLogo(file){
    return new Promise((ok,ko)=>{
      if(!file||!/^image\//.test(file.type))return ko(new Error('Ce fichier n’est pas une image.'));
      const fr=new FileReader();fr.onerror=()=>ko(new Error('Lecture du fichier impossible.'));
      fr.onload=()=>{
        if(file.type==='image/svg+xml')return ok(fr.result); // vectoriel : gardé tel quel
        const im=new Image();im.onerror=()=>ko(new Error('Image illisible.'));
        im.onload=()=>{const s=Math.min(1,MAX_PX/Math.max(im.width,im.height)),c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));
          c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/png'))};
        im.src=fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function blocLogo(cle,titre,aide,defaut,fond){
    const r=reg(),perso=!!r[cle];
    return '<div class="regLogo" data-cle="'+cle+'"><div class="regLogoApercu" style="background:'+fond+'"><img src="'+esc(r[cle]||defaut)+'" alt="Logo actuel — '+esc(titre)+'"></div>'+
      '<div class="regLogoTexte"><h3>'+esc(titre)+'</h3><p class="hint">'+esc(aide)+'</p><p class="regEtat">'+(perso?'Logo personnalisé':'Logo d’origine')+'</p>'+
      '<div class="actions"><label class="btn primary small regChoisir"><svg class="ic" aria-hidden="true"><use href="#i-image"/></svg> Changer le logo<input type="file" accept="image/*" hidden></label>'+
      (perso?'<button type="button" class="btn ghost small regDefaut">Remettre le logo d’origine</button>':'')+'</div></div></div>';
  }
  function render(){
    const h=$('reglagesBox');if(!h)return;const r=reg();
    h.innerHTML=
      '<div class="card"><h2>Logos</h2>'+
        blocLogo('logoEntete','En-tête de l’application','Affiché en haut à gauche de chaque écran. Une image au fond transparent (PNG ou SVG) rend le mieux.',LOGO_ENTETE,'#fff')+
        blocLogo('logoDocs','Documents imprimés','Repris en tête de la fiche imprimée (PDF) et des pages du CRT.',LOGO_DOCS,'#fff')+
      '</div>'+
      '<div class="card"><h2>Affichage</h2>'+REGLAGES_CASES.map(([k,lib,aide,def])=>
        '<label class="regCase"><input type="checkbox" data-cle="'+k+'"'+((k in r?r[k]:def)?' checked':'')+'><span><b>'+esc(lib)+'</b><small>'+esc(aide)+'</small></span></label>').join('')+
      '</div>'+
      '<p class="note">Ces réglages sont propres à cet appareil. Ils sont repris dans la sauvegarde JSON (onglet Données).</p>';
    h.querySelectorAll('.regLogo').forEach(b=>{
      const cle=b.dataset.cle;
      b.querySelector('input[type=file]').onchange=async e=>{
        const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
        try{reg()[cle]=await lireLogo(f);enregistrer();appliquer();render();dire('Logo mis à jour')}
        catch(err){dire(err.message||'Logo non modifié')}
      };
      const d=b.querySelector('.regDefaut');if(d)d.onclick=()=>{delete reg()[cle];enregistrer();appliquer();render();dire('Logo d’origine remis')};
    });
    h.querySelectorAll('.regCase input').forEach(c=>c.onchange=()=>{reg()[c.dataset.cle]=c.checked;enregistrer();appliquer()});
  }
  window.renderReglages=render;window.appliquerReglages=appliquer;
  appliquer();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',appliquer);
})();
