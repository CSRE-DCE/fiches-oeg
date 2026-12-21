/* Guidage de la saisie d'une fiche terrain, à l'écran seulement (fiche-guidage.css, media="screen") :
 *  - compteur par chapitre dans le titre (« 5/7 », puis « Complet ») et bouton « Reste N champs » dans la barre
 *    du bas, qui amène au prochain champ vide ;
 *  - listes fixes (10 choix au plus, mode et contrôle des mesures in situ compris) affichées en boutons radio à
 *    un appui ; la liste reste dans la page, cachée visuellement, et porte toujours la valeur (enregistrement,
 *    brouillon, impression inchangés) ;
 *  - clavier : pavé décimal sur les nombres, touche « Suivant » qui passe à la case de saisie suivante ;
 *  - hauteurs de l'en-tête et de la barre du bas mesurées pour les marges de défilement (charte-oeg.css) ;
 *  - champs conditionnels (« Type de contrôle » si contrôle qualité = Oui…) affichés seulement quand la réponse
 *    les demande, ou s'ils contiennent déjà quelque chose ;
 *  - reprise de la fiche précédente du jour pour ce qui ne change pas d'une station à l'autre (organisme,
 *    préleveurs, boîtier, sondes…), signalée et annulable ;
 *  - intertitres du chapitre 3.
 * Tout élément ajouté porte la classe « guide » : la fiche imprimée l'ignore (js/fiche-print.js), et la feuille
 * fiche-guidage.css est désactivée le temps de relire le formulaire pour l'impression. */
(function(){
  const $=id=>document.getElementById(id);
  const CARDS=['missionCard','mediaCard','sampleCard','specificCard','siteCard','insituCard','obsCard','signCard'];
  const shown=el=>!!el&&el.getClientRects().length>0;
  const st=()=>(typeof state!=='undefined'&&state)||{};
  const radioVal=name=>document.querySelector('input[type=radio][name="'+CSS.escape(name)+'"]:checked')?.value||'';
  const nonRealise=()=>document.body.classList.contains('nonRealise');
  const ficheOuverte=()=>!!($('new')?.classList.contains('active')&&st().network&&st().station);

  // Champs facultatifs : jamais comptés comme oubliés (texte libre, aides, valeurs relevées au laboratoire…)
  const FACULTATIFS=new Set(['photoGroup','photoAnnexeObs','legendeAutre','uncertaintySource','tempReception','custodyObs','siteObs','comment','rcoBioObs','signName2']);
  // Champs affichés seulement quand la réponse les demande (ou s'ils contiennent déjà quelque chose)
  const CONDITIONS=[
    {id:'qcType',name:'qc',value:'Oui'},
    {id:'representativeJustification',name:'representative',value:'Non'},
    {id:'rcoInvRef',name:'rcoInv',value:'Oui'},
    {id:'rcoDiaRef',name:'rcoDia',value:'Oui'}
  ];
  const condition=id=>CONDITIONS.find(c=>c.id===id);

  // ---------- Champs conditionnels ----------
  function conditions(){
    CONDITIONS.forEach(c=>{
      const el=$(c.id);if(!el)return;
      const garde=radioVal(c.name)===c.value||String(el.value||'').trim()!=='';
      (el.closest('.field')||el).classList.toggle('siCache',!garde);
    });
  }

  // ---------- Boutons radio pour les listes fixes ----------
  // Listes longues ou propres à la tablette (stations, organismes, codes GMAO, opérateurs) : liste déroulante gardée
  const CHOIX_CARDS=['missionCard','sampleCard','specificCard','siteCard','insituCard'];
  const CHOIX_MAX=10; // au-delà (teinte de l'eau : 12), la liste déroulante reste plus courte à parcourir
  const CHOIX_EXCLUS=/^(station|session|activity|bioOperation|org|signName|photoGroup|insituBoitier|ig_|el_probe_)/;
  const CHOIX_TABLEAU=/^(imode_|iq_)/; // dans le tableau des mesures in situ : mode et contrôle seulement
  const texteChoix=t=>String(t||'').replace(/^\s*\[\d+\]\s*/,'').trim(); // « [1] Ensoleillé » → « Ensoleillé »
  function syncChoix(sel){
    const box=sel._choix;if(!box)return;
    box.querySelectorAll('button').forEach(b=>{const on=b.dataset.v===sel.value;b.setAttribute('aria-checked',on?'true':'false');b.classList.toggle('on',on);b.disabled=sel.disabled});
    box.classList.toggle('fieldMissing',sel.classList.contains('fieldMissing'));
  }
  function choixRapides(){
    document.querySelectorAll(CHOIX_CARDS.map(c=>'#'+c+' select').join(',')).forEach(sel=>{
      if(!sel.id||sel.multiple||CHOIX_EXCLUS.test(sel.id)||sel.closest('.guide')||(sel.closest('table')&&!CHOIX_TABLEAU.test(sel.id)))return;
      const opts=[...sel.options].filter(o=>o.value!=='');
      const sig=opts.map(o=>o.value+'\u0001'+o.text).join('\u0002');
      if(opts.length<2||opts.length>(sel.id==='teinte'?12:CHOIX_MAX)){ /* teinte : pastilles de couleur, lisibles même à 12 */if(sel._choix){sel._choix.remove();sel._choix=null;sel.classList.remove('choixMasque');sel.removeAttribute('tabindex');sel.removeAttribute('aria-hidden')}return}
      if(!sel._choix||sel._choix._sig!==sig||!sel._choix.isConnected){
        sel._choix?.remove();
        const box=document.createElement('div');box.className='guide choixRapides';box.setAttribute('role','radiogroup');box._sig=sig;
        const lab=sel.closest('.field')?.querySelector(':scope > label');
        const ligne=sel.closest('tr')?.querySelector('td b')?.textContent;
        if(lab)box.setAttribute('aria-label',texteChoix(lab.childNodes[0]?.textContent||lab.textContent));
        else if(ligne)box.setAttribute('aria-label',ligne+' — '+(sel.id.startsWith('imode_')?'mode de mesure':'contrôle'));
        opts.forEach(o=>{
          const b=document.createElement('button');b.type='button';b.className='choix';b.dataset.v=o.value;b.setAttribute('role','radio');
          b.textContent=texteChoix(o.text);
          const code=String(o.text||'').match(/^\s*\[(\d+)\]/); // code SANDRE affiché comme sur la fiche d'origine : « (1) »
          if(code)b.insertAdjacentHTML('beforeend',' <span class="codeChoix">('+code[1]+')</span>');
          const pic=typeof picto==='function'?picto(sel.id,o.value):'';
          if(pic){b.insertAdjacentHTML('afterbegin',pic);b.classList.add('avecPicto')}
          b.onclick=()=>{
            const vide=[...sel.options].some(x=>x.value==='');
            sel.value=(sel.value===o.value&&vide)?'':o.value; // second appui : réponse retirée (si la liste le permet)
            sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));
            syncChoix(sel);rafraichir();
          };
          box.appendChild(b);
        });
        sel.after(box);sel._choix=box;
        sel.classList.add('choixMasque');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
      }
      syncChoix(sel);
    });
  }

  // ---------- Compteur par chapitre ----------
  function saisissable(e){
    if(e.disabled||e.readOnly||e.closest('.guide'))return false;
    if(['file','hidden','button','submit'].includes(e.type))return false;
    return shown(e.type==='radio'||e.type==='checkbox'?(e.closest('label')||e):e);
  }
  function facultatif(e){
    if(FACULTATIFS.has(e.id))return true;
    if(e.closest('.compAutre'))return false; // « Autre » à préciser : obligatoire
    if(e.closest('.compOpt')&&!e.closest('.compReq'))return true; // tableaux des compartiments : remplis selon les passages
    if(condition(e.id))return false; // affiché parce que la réponse le demande : à remplir
    if(e.id==='obs')return !nonRealise(); // motif obligatoire quand le prélèvement n'est pas réalisé
    if(e.tagName==='TEXTAREA')return true;
    return /préciser|facultatif/i.test(e.placeholder||'');
  }
  const rempli=e=>String(e.value||'').trim()!=='';
  const cible=e=>e._choix||e;
  function unites(card){
    const out=[],vus=new Set();
    // Mesures in situ (hors EL) : une ligne « non mesuré » vaut une case remplie
    card.querySelectorAll('table.insituTable tbody tr').forEach(tr=>{
      tr.querySelectorAll('input,select,textarea').forEach(e=>vus.add(e));
      const mode=tr.querySelector('select[id^="imode_"]');
      tr.classList.toggle('nonMesure',!!mode&&mode.value==='non mesuré');
      if(!shown(tr))return;
      if(mode&&mode.value==='non mesuré'){out.push({el:cible(mode),ok:true});return}
      tr.querySelectorAll('input,select').forEach(e=>{if(saisissable(e))out.push({el:cible(e),ok:rempli(e),id:e.id})});
    });
    const radios=new Set();
    card.querySelectorAll('input,select,textarea').forEach(e=>{
      if(vus.has(e))return;
      if(e.type==='checkbox'){
        // Préleveurs : au moins un ; les autres cases à cocher sont des choix facultatifs
        if(e.closest('#preleveurs')&&!radios.has('#preleveurs')&&shown($('preleveurs'))){radios.add('#preleveurs');out.push({el:$('preleveurs'),ok:(st().preleveurs||[]).length>0})}
        return;
      }
      if(!saisissable(e))return;
      if(e.type==='radio'){
        if(radios.has(e.name))return;radios.add(e.name);
        const groupe=[...card.querySelectorAll('input[type=radio][name="'+CSS.escape(e.name)+'"]')];
        out.push({el:e.closest('.radioGrid')||e.closest('label')||e,ok:groupe.some(x=>x.checked)});return;
      }
      if(facultatif(e))return;
      out.push({el:cible(e),ok:rempli(e),id:e.id});
    });
    if(card.id==='mediaCard')out.push({el:card.querySelector('.photoGroups')||card.querySelector('.photoSourceBtns')||card,ok:(st().photos||[]).length>0});
    if(card.id==='signCard'){const c=$('signature');if(shown(c))out.push({el:c,ok:typeof canvasData==='function'&&!!canvasData('signature')})}
    return out;
  }
  let dernierBilan=[];
  // Cases obligatoires encore vides : classe « aRemplir » (repère orange à l'écran, rien à l'impression)
  function marquerVides(b){
    const vides=new Set();
    b.forEach(c=>c.unites.forEach(u=>{
      if(u.ok||!u.el)return;vides.add(u.el);
      const f=u.el.closest&&u.el.closest('.field');if(f&&!u.el.closest('td'))vides.add(f);
    }));
    document.querySelectorAll('.aRemplir').forEach(e=>{if(!vides.has(e))e.classList.remove('aRemplir')});
    vides.forEach(e=>e.classList.add('aRemplir'));
    const nb=$('voirVidesBtn')?.querySelector('.vvNb');if(nb){const n=b.reduce((t,c)=>t+c.unites.filter(u=>!u.ok).length,0);nb.textContent=n?String(n):''}
  }
  // Bouton flottant marche / arrêt : montre ou cache le repère des cases vides (choix gardé sur l'appareil)
  const CLE_VIDES='oeg_voir_vides';
  function boutonVides(){
    let b=$('voirVidesBtn');
    if(!b){
      b=document.createElement('button');b.type='button';b.id='voirVidesBtn';b.className='guide voirVidesBtn';
      b.innerHTML='<span class="vvInter" aria-hidden="true"></span><span>Cases vides</span><span class="vvNb"></span>';
      const on=()=>{let v=false;try{v=localStorage.getItem(CLE_VIDES)==='1'}catch(e){}return v};
      const appliquer=v=>{document.body.classList.toggle('voirVides',v);b.setAttribute('aria-pressed',v?'true':'false');b.title=v?'Masquer le repère des cases à remplir':'Repérer les cases à remplir'};
      b.onclick=()=>{const v=!document.body.classList.contains('voirVides');try{localStorage.setItem(CLE_VIDES,v?'1':'0')}catch(e){}appliquer(v)};
      appliquer(on());document.body.appendChild(b);
    }
    b.classList.toggle('vu',!!($('new')?.classList.contains('active')&&ficheOuverte()));
  }
  function bilan(){
    if(!ficheOuverte())return [];
    return CARDS.map($).filter(c=>c&&shown(c)).map(card=>{const u=unites(card);return {card,unites:u,ok:u.filter(x=>x.ok).length,total:u.length}});
  }
  function compteurs(b){
    CARDS.forEach(id=>{const h=$(id)?.querySelector(':scope > h2');if(!h)return;const c=b.find(x=>x.card.id===id);
      if(!c||!c.total){delete h.dataset.progres;h.classList.remove('complet');return}
      h.dataset.progres=c.ok===c.total?'Complet':c.ok+'/'+c.total;h.classList.toggle('complet',c.ok===c.total);
    });
  }

  // ---------- Bouton « Reste N champs » ----------
  let bouton=null,derniere=null;
  function assurerBouton(){
    if(bouton&&bouton.isConnected)return bouton;
    const save=$('save');if(!save)return null;
    bouton=document.createElement('button');bouton.type='button';bouton.id='resteBtn';bouton.className='btn ghost guide';
    bouton.onclick=allerAuSuivant;
    save.before(bouton);return bouton;
  }
  const posY=el=>el.getBoundingClientRect().top+window.scrollY;
  function allerAuSuivant(){
    dernierBilan=bilan();
    const manquants=dernierBilan.flatMap(c=>c.unites.filter(u=>!u.ok)).filter(u=>shown(u.el)).sort((a,b)=>posY(a.el)-posY(b.el));
    if(!manquants.length)return;
    const r=derniere&&derniere.isConnected?derniere.getBoundingClientRect():null;
    const y0=r&&r.bottom>0&&r.top<innerHeight?posY(derniere)+1:window.scrollY+140;
    const u=manquants.find(x=>posY(x.el)>=y0)||manquants[0];
    derniere=u.el;
    u.el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
    u.el.classList.remove('cibleGuide');void u.el.offsetWidth;u.el.classList.add('cibleGuide');
    setTimeout(()=>u.el.classList.remove('cibleGuide'),1600);
    // Pas de clavier qui s'ouvre tout seul sur tablette : focus seulement sans écran tactile
    const f=u.el.matches('input,select,textarea,button')?u.el:u.el.querySelector('input,select,textarea,button');
    if(f&&!matchMedia('(pointer: coarse)').matches)f.focus({preventScroll:true});
  }
  // ---------- Gros bouton « Imprimer / PDF » dans la barre du bas (à la place de « Reste N champs ») ----------
  function boutonImprimer(){
    if($('barPrintBtn'))return;
    const save=$('save');if(!save)return;
    const p=document.createElement('button');p.type='button';p.id='barPrintBtn';p.className='btn guide barPrint';
    p.innerHTML=(typeof icone==='function'?icone('imprimer'):'')+'<span>Imprimer / PDF</span>';
    p.onclick=()=>$('printBtn')?.click();
    save.before(p);
  }
  function majBouton(b){
    boutonImprimer();
    const btn=assurerBouton();if(!btn)return;
    const reste=b.reduce((n,c)=>n+c.total-c.ok,0),total=b.reduce((n,c)=>n+c.total,0);
    btn.hidden=!ficheOuverte()||!total;
    btn.classList.toggle('complet',!reste);
    btn.innerHTML=reste?(typeof icone==='function'?icone('loupe'):'')+'<span>Reste '+reste+'<span class="mot"> champ'+(reste>1?'s':'')+'</span></span>':(typeof icone==='function'?icone('coche'):'')+'<span>Fiche complète</span>';
    btn.setAttribute('aria-label',reste?'Aller au prochain champ à remplir ('+reste+' restant'+(reste>1?'s':'')+')':'Tous les champs à remplir le sont');
  }

  // ---------- Intertitres du chapitre 3 ----------
  function intertitres(){
    const m=$('missionCard');if(!m||m.querySelector('.gTitre'))return;
    [['gEquipe','Équipe et horaires'],['gLieu','Localisation'],['gMethode','Méthode']].forEach(([c,t])=>{
      const d=document.createElement('div');d.className='guide gTitre '+c;d.setAttribute('role','heading');d.setAttribute('aria-level','3');d.textContent=t;m.appendChild(d);
    });
  }

  // ---------- Reprise de la fiche précédente du jour ----------
  const REPRISE_FICHE=['insituBoitier','transportFroid','transportSuivi','transportAgent'];
  const REPRISE_PREFIXES=/^(ig_|ic_|el_probe_)/;
  let reprise=null; // {annuler:[{el,avant}], preleveursAvant, banniere}
  const jour=d=>{const x=new Date(d);return isNaN(x)?'':x.toLocaleDateString('fr-FR')};
  function ficheDuJour(){
    if(typeof records==='undefined')return null;
    const auj=new Date().toLocaleDateString('fr-FR');
    return records.filter(r=>r&&!r.conflict&&jour(r.savedAt||r.lifecycle?.createdAt)===auj)
      .sort((a,b)=>String(b.savedAt||'').localeCompare(String(a.savedAt||'')))[0]||null;
  }
  function poser(el,v,annuler){
    if(!el||v===undefined||v===null||v===''||rempli(el))return false;
    if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===v))return false; // appareil absent de cette tablette
    annuler.push({el,avant:el.value});el.value=v;el.classList.add('repris');
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    return true;
  }
  function reprendre(){
    if(st().editing||!st().station)return;
    const prev=ficheDuJour();if(!prev)return;
    const v=prev.formValues?.v||{},annuler=[];let n=0;
    // Organisme et préleveurs, si aucun préleveur n'est encore coché
    let preleveursAvant=null;
    if(!(st().preleveurs||[]).length&&(prev.preleveurs||[]).length&&prev.organisme&&$('org')){
      const org=$('org');
      if(org.value!==prev.organisme&&[...org.options].some(o=>o.value===prev.organisme)){annuler.push({el:org,avant:org.value});org.value=prev.organisme;org.dispatchEvent(new Event('change',{bubbles:true}))}
      if(org.value===prev.organisme){preleveursAvant=[];state.preleveurs=[...prev.preleveurs];if(typeof refreshPreUI==='function')refreshPreUI();$('preleveurs')?.classList.add('repris');n++}
    }
    if(prev.network===st().network){if(poser($('methodRef'),prev.methodRef,annuler))n++;if(poser($('methodVersion'),prev.methodVersion,annuler))n++}
    REPRISE_FICHE.forEach(id=>{if(poser($(id),v[id],annuler))n++});
    Object.keys(v).filter(id=>REPRISE_PREFIXES.test(id)).forEach(id=>{if(poser($(id),v[id],annuler))n++});
    if(!n)return;
    reprise?.banniere?.remove();
    const b=document.createElement('div');b.className='guide banner info repriseBanniere';
    const h=prev.heureFin||prev.heureDebut||'',nom=prev.stationInfo?.nom||prev.station||'';
    b.innerHTML=(typeof icone==='function'?icone('dupliquer'):'')+' <span><b>'+n+' champ'+(n>1?'s':'')+' repris de la fiche précédente</b>'+(nom?' ('+escapeHTML(nom)+(h?', '+escapeHTML(h):'')+')':'')+' : organisme, préleveurs, boîtier, sondes, transport… Vérifie-les, ils sont encadrés en pointillés.</span>';
    const annulerBtn=document.createElement('button');annulerBtn.type='button';annulerBtn.className='btn ghost small';annulerBtn.textContent='Annuler la reprise';
    annulerBtn.onclick=annulerReprise;b.appendChild(annulerBtn);
    const m=$('missionCard');m?.querySelector(':scope > h2')?.after(b);
    reprise={annuler,preleveursAvant,banniere:b};
    rafraichir();
  }
  function annulerReprise(){
    if(!reprise)return;
    reprise.annuler.reverse().forEach(({el,avant})=>{el.value=avant;el.classList.remove('repris');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
    if(reprise.preleveursAvant){state.preleveurs=reprise.preleveursAvant;if(typeof refreshPreUI==='function')refreshPreUI()}
    finReprise();rafraichir();
  }
  function finReprise(){
    reprise?.banniere?.remove();reprise=null;
    document.querySelectorAll('.repris').forEach(e=>e.classList.remove('repris'));
  }
  const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // ---------- Pictogrammes des paramètres in situ ----------
  // Famille de couleur de chaque paramètre : pH et températures en jaune, salinité et conductivités en vert,
  // oxygène en bleu, turbidité en gris
  const FAMILLES={ph:'jaune',temp:'jaune',air:'jaune',sal:'vert',cond:'vert',condus:'vert',condms:'vert',o2mg:'bleu',o2pc:'bleu',turb:'gris',redox:'gris'};
  const NOMS_ENTIERS={temp:'Température',ph:'pH',sal:'Salinité',condus:'Conductivité',condms:'Conductivité',o2mg:'Oxygène dissous',o2pc:'Saturation en oxygène',turb:'Turbidité'};

  // ---------- Turbidité : moyenne des 3 mesures affichée en grand (petit libellé, valeur à la taille des mesures) ----------
  // Le texte d'origine (« Moyenne des 3 mesures : … NTU ») reste dans le formulaire pour la fiche imprimée.
  function moyennesTurbidite(){
    document.querySelectorAll('#insituCard .elTurbAvg,#insituCard .turbAvg').forEach(a=>{
      if(a._moy)return;a._moy=true;a.classList.add('moyOrig');
      const g=document.createElement('div');g.className='guide moyTurb';g.setAttribute('aria-live','polite');a.after(g);
      const maj=()=>{const m=a.textContent.match(/:\s*(.+)$/),v=m?m[1].trim():'—',n=v.match(/^([\d.,-]+)\s*(.*)$/);
        g.innerHTML='<span class="mtLib">Moyenne</span><span class="mtVal">'+(n?escapeHTML(n[1].replace('.',','))+' <small>'+escapeHTML(n[2])+'</small>':'—')+'</span>';
        g.classList.toggle('vide',!n)};
      new MutationObserver(maj).observe(a,{childList:true,characterData:true,subtree:true});maj();
    });
  }

  // ---------- EL : conductivité sur une seule ligne, unité au choix ----------
  // Le formulaire garde ses deux lignes (µS/cm et mS/cm, enregistrées et imprimées comme avant) ; à l'écran une
  // seule est montrée, celle de l'unité choisie. Changer d'unité reporte les valeurs déjà tapées dans l'autre ligne.
  const NIVEAUX=['surf','inter','fond'];
  const valsCond=u=>NIVEAUX.map(d=>$('el_cond'+u+'_'+d)).filter(Boolean);
  const condRempli=u=>valsCond(u).some(i=>String(i.value).trim()!=='');
  function conductiviteUnique(){
    const ru=$('el_condus_surf')?.closest('tr'),rm=$('el_condms_surf')?.closest('tr');if(!ru||!rm)return;
    if(!ru._cond){
      ru._cond=true;
      const box=document.createElement('div');box.className='guide choixRapides condUnite';box.setAttribute('role','radiogroup');box.setAttribute('aria-label','Unité de la conductivité');
      box.innerHTML='<button type="button" class="choix" role="radio" data-u="us">µS/cm</button><button type="button" class="choix" role="radio" data-u="ms">mS/cm</button>';
      box.querySelectorAll('button').forEach(b=>b.onclick=()=>changerUnite(b.dataset.u,true));
      ru._condBox=box;
      // Conversion affichée sous chaque valeur en mS/cm
      NIVEAUX.forEach(d=>{const i=$('el_condms_'+d);if(!i)return;const c=document.createElement('div');c.className='guide condConv';c.setAttribute('aria-live','polite');i.after(c);
        const maj=()=>{const v=parseFloat(String(i.value).replace(',','.'));c.textContent=Number.isFinite(v)?'= '+(Math.round(v*1000*10)/10).toLocaleString('fr-FR')+' µS/cm':''};
        i.addEventListener('input',maj);i._majConv=maj;maj()});
      changerUnite(condRempli('ms')&&!condRempli('us')?'ms':'us',false);
    }
    // Fiche rouverte : la ligne remplie est celle qu'on montre
    const vis=ru.classList.contains('condCachee')?'ms':'us',autre=vis==='us'?'ms':'us';
    if(condRempli(autre)&&!condRempli(vis))changerUnite(autre,false);
    NIVEAUX.forEach(d=>$('el_condms_'+d)?._majConv?.());
    function changerUnite(u,reporter){
      const de=u==='us'?'ms':'us';
      if(reporter){
        NIVEAUX.forEach(d=>{const a=$('el_cond'+de+'_'+d),b=$('el_cond'+u+'_'+d);if(a&&b&&String(a.value).trim()!==''&&String(b.value).trim()===''){b.value=a.value;a.value='';a.dispatchEvent(new Event('input',{bubbles:true}));b.dispatchEvent(new Event('input',{bubbles:true}))}});
        const pa=$('el_probe_cond'+de),pb=$('el_probe_cond'+u);
        if(pa&&pb&&pa.value&&!pb.value){if(![...pb.options].some(o=>o.value===pa.value))pb.add(new Option(pa.value,pa.value));pb.value=pa.value;pa.value='';pa.dispatchEvent(new Event('change',{bubbles:true}));pb.dispatchEvent(new Event('change',{bubbles:true}))}
      }
      ru.classList.toggle('condCachee',u!=='us');rm.classList.toggle('condCachee',u!=='ms');
      const cible=(u==='us'?ru:rm).querySelector('td');(cible.querySelector('.nomLong')||cible.querySelector('.picParamBox')||cible.firstChild)?.after?.(ru._condBox);
      ru._condBox.querySelectorAll('button').forEach(b=>{const on=b.dataset.u===u;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false')});
    }
  }

  // ---------- Campagne / session : un bouton par session, période et saison en complément ----------
  // « S4 - Décembre 2026 (saison sèche) » → S4 / Décembre 2026 / saison sèche ; « Juillet 2026 » → Juillet 2026
  function decoupeSession(l){
    const el=(typeof DATA!=='undefined'&&DATA.EL_SESSIONS||[]).find(x=>x.label===l);
    if(el)return {code:el.code,periode:el.mois,saison:el.saison};
    const m=String(l).match(/^\s*(S\d+)\s*-\s*(.*?)\s*(?:\((.*)\))?\s*$/);
    if(m)return {code:m[1],periode:m[2],saison:m[3]||''};
    return {code:'',periode:String(l),saison:''};
  }
  function sessionBoutons(){
    const sel=$('session');if(!sel)return;
    const opts=[...sel.options].filter(o=>o.value!=='');
    const sig=opts.map(o=>o.value).join('\u0002');
    if(!opts.length){sel._sess?.remove();sel._sess=null;sel.classList.remove('choixMasque');return}
    if(!sel._sess||sel._sess._sig!==sig||!sel._sess.isConnected){
      sel._sess?.remove();
      const box=document.createElement('div');box.className='guide sessionsBoutons';box.setAttribute('role','radiogroup');box.setAttribute('aria-label','Campagne / session');box._sig=sig;
      opts.forEach(o=>{
        const d=decoupeSession(o.value),b=document.createElement('button');b.type='button';b.className='sessionBtn';b.dataset.v=o.value;b.setAttribute('role','radio');
        b.innerHTML=(d.code?'<b class="sbCode">'+escapeHTML(d.code)+'</b>':'')+'<span class="sbPeriode">'+escapeHTML(d.periode)+'</span>'+(d.saison?'<span class="sbSaison">'+escapeHTML(d.saison)+'</span>':'');
        b.onclick=()=>{sel.value=o.value;sel.dispatchEvent(new Event('change',{bubbles:true}));syncSessions()};
        box.appendChild(b);
      });
      sel.after(box);sel._sess=box;sel.classList.add('choixMasque');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
    }
    syncSessions();
  }
  function syncSessions(){
    const sel=$('session'),box=sel&&sel._sess;if(!box)return;
    box.querySelectorAll('.sessionBtn').forEach(b=>{const on=b.dataset.v===sel.value;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false')});
  }

  // ---------- Station : libellé « Nom de la station » et recherche en tapant ----------
  const sansAccent=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  function rechercheStation(){
    const sel=$('station');if(!sel)return;const field=sel.closest('.field');if(!field)return;
    const lab=field.querySelector(':scope > label');
    // Écran : « Nom de la station » ; la fiche imprimée garde son libellé (le texte d'écran est un élément .guide)
    if(lab&&!lab.querySelector('.libEcran')){lab.innerHTML='<span class="libImpr">'+escapeHTML(lab.textContent)+'</span><span class="guide libEcran">Nom de la station</span>'}
    let box=field.querySelector('.stationRecherche');
    if(!box){
      box=document.createElement('div');box.className='guide stationRecherche';
      box.innerHTML='<div class="srChamp"><svg class="ic" aria-hidden="true"><use href="#i-loupe"/></svg><input type="search" placeholder="Tapez un nom ou un code de station" aria-label="Rechercher une station" autocomplete="off" enterkeyhint="search"></div><div class="srResultats" role="listbox" aria-label="Stations trouvées"></div>';
      sel.before(box);
      const inp=box.querySelector('input'),res=box.querySelector('.srResultats');
      const choisir=v=>{sel.value=v;sel.dispatchEvent(new Event('change',{bubbles:true}));inp.value='';res.innerHTML='';inp.blur()};
      const lister=()=>{
        const q=sansAccent(inp.value.trim());res.innerHTML='';if(!q)return;
        const codes={};(typeof stationsFor==='function'?stationsFor(st().network,st().activity):[]).forEach(x=>codes[x.nom]=x.code||x.code_bss||'');
        const hits=[...sel.options].filter(o=>o.value&&(sansAccent(o.text).includes(q)||sansAccent(codes[o.value]).includes(q))).slice(0,8);
        if(!hits.length){res.innerHTML='<div class="srVide">Aucune station ne correspond</div>';return}
        hits.forEach(o=>{const b=document.createElement('button');b.type='button';b.className='srItem';b.setAttribute('role','option');
          b.innerHTML='<span>'+escapeHTML(o.text)+'</span>'+(codes[o.value]?'<small>'+escapeHTML(codes[o.value])+'</small>':'');
          b.onclick=()=>choisir(o.value);res.appendChild(b)});
      };
      inp.addEventListener('input',lister);
      inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();const f=res.querySelector('.srItem');if(f)f.click()}else if(e.key==='Escape'){inp.value='';res.innerHTML=''}});
    }
    box.hidden=sel.options.length<=1;
    // Station touchée avant d'avoir choisi le réseau / marché : on montre où commencer
    if(!field._appelReseau){
      field._appelReseau=true;
      const msg=document.createElement('div');msg.className='guide appelReseau';msg.setAttribute('role','status');msg.hidden=true;
      msg.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-alerte"/></svg><span>Choisissez d’abord le <b>réseau / marché</b> ci-dessus.</span>';
      lab?lab.after(msg):field.prepend(msg);
      let t=0;
      const appel=e=>{
        if(st().network)return;
        e.preventDefault();sel.blur();
        const n=$('networks');if(!n)return;
        msg.hidden=false;msg.classList.remove('entre');void msg.offsetWidth;msg.classList.add('entre');
        n.classList.remove('appel');void n.offsetWidth;n.classList.add('appel');
        const r=n.getBoundingClientRect(),haut=document.querySelector('.top')?.getBoundingClientRect().bottom||0;
        if(r.top<haut||r.bottom>innerHeight)n.scrollIntoView({behavior:'smooth',block:'center'});
        clearTimeout(t);t=setTimeout(()=>{n.classList.remove('appel');msg.hidden=true},3200);
      };
      sel.addEventListener('mousedown',appel);sel.addEventListener('touchstart',appel,{passive:false});
      sel.addEventListener('keydown',e=>{if([' ','Enter','ArrowDown','ArrowUp'].includes(e.key))appel(e)});
      $('networks')?.addEventListener('click',()=>{clearTimeout(t);$('networks').classList.remove('appel');msg.hidden=true});
    }
  }

  // ---------- Informations station : nom de la station en grand, campagne / session dessous ----------
  function stationVedette(){
    const card=$('autoCard');if(!card)return;
    let v=card.querySelector('.stationVedette');
    const nom=st().station||'';
    if(!nom){v?.remove();majCollante();return}
    if(!v){v=document.createElement('div');v.className='guide stationVedette';card.querySelector(':scope > h2')?.after(v)}
    const txt=id=>{const e=$(id);return e&&e.value&&shown(e.closest('.field')||e)?(e.selectedOptions?.[0]?.textContent||e.value).trim():''};
    const sous=[txt('session'),txt('activity')].filter(Boolean);
    if(!sous.length&&st().network)sous.push(typeof netLabel==='function'?netLabel(st().network):st().network);
    // Surtitre : réseau et code de la station (code BSS pour les eaux souterraines)
    const s=typeof getStation==='function'?getStation():null,code=s?(s.code||s.code_bss||''):'';
    const sur=[st().network||'',code?'Station '+code:''].filter(Boolean).join(' · ');
    const sig=sur+'|'+nom+'|'+sous.join('|');if(v._sig===sig)return;v._sig=sig;
    v.innerHTML=(sur?'<div class="svSur">'+escapeHTML(sur)+'</div>':'')+'<div class="svNom">'+escapeHTML(nom)+'</div>'+(sous.length?'<div class="svSous">'+escapeHTML(sous.join(' · '))+'</div>':'');
    const c=stationCollante();c.innerHTML='<div class="scTexte">'+(sur?'<span class="svSur">'+escapeHTML(sur)+'</span>':'')+'<span class="svNom">'+escapeHTML(nom)+'</span></div>'+(sous.length?'<span class="svSous">'+escapeHTML(sous.join(' · '))+'</span>':'');
    majCollante();
  }
  // Bandeau station collé sous l'en-tête : visible dès que le bloc station est passé sous l'en-tête en défilant
  function stationCollante(){
    let c=$('stationCollante');
    if(!c){c=document.createElement('div');c.id='stationCollante';c.className='guide stationCollante';c.setAttribute('aria-hidden','true');document.body.appendChild(c)}
    return c;
  }
  let rafCollante=0;
  function majCollante(){
    const c=$('stationCollante');if(!c)return;
    const v=document.querySelector('#autoCard .stationVedette'),top=document.querySelector('.top');
    const surFiche=$('new')?.classList.contains('active');
    let ht=top?top.getBoundingClientRect().bottom:0;
    // Onglets collés sous le bandeau du haut (en-tête réduit au défilement) : le bandeau station se place
    // dessous, sinon il glissait sous les onglets
    const tb=document.querySelector('.tabs')?.getBoundingClientRect();
    if(tb&&tb.height&&tb.top<=ht+1&&tb.bottom>ht)ht=tb.bottom;
    const montre=!!(v&&surFiche&&v.getBoundingClientRect().bottom<ht+4);
    c.style.top=Math.max(0,ht)+'px';
    boutonVides();
    if(c.classList.contains('vu')!==montre){c.classList.toggle('vu',montre);document.documentElement.classList.toggle('avecStation',montre)}
  }
  window.addEventListener('scroll',()=>{if(!rafCollante)rafCollante=requestAnimationFrame(()=>{rafCollante=0;majCollante()})},{passive:true});
  window.addEventListener('resize',()=>majCollante());
  document.addEventListener('click',e=>{if(e.target.closest('.tab'))setTimeout(majCollante,0)});

  // ---------- Échantillonnage : pictogramme devant les titres ----------
  const TITRES_PICTO=[[/^Gants nitriles/i,'gants'],[/^Moyen d.échantillonnage/i,'echantillonnage'],[/^Moyen de refroidissement/i,'froid'],
    [/^Suivi (de la )?température/i,'suiviTemp'],[/^Organisme récepteur/i,'recepteur'],[/^Date \/ heure remise/i,'remise']];
  function titresIllustres(){
    if(typeof pictoTitre!=='function')return;
    document.querySelectorAll('#sampleCard .field > label').forEach(l=>{
      if(l.querySelector('.picTitre'))return;
      const t=(l.childNodes[0]?.textContent||'').trim(),m=TITRES_PICTO.find(([re])=>re.test(t));if(!m)return;
      const svg=pictoTitre(m[1]);if(!svg)return;
      l.insertAdjacentHTML('afterbegin','<span class="guide picTitre">'+svg+'</span>');l.classList.add('avecPicTitre');
    });
  }
  function pictosParametres(){
    if(typeof pictoParam!=='function')return;
    document.querySelectorAll('#insituCard table tbody tr').forEach(tr=>{
      const td=tr.querySelector('td');if(!td||td.querySelector('.picParamBox'))return;
      const inp=tr.querySelector('input[id^="iv_"],input[id^="el_"]:not([id^="el_depth"])');if(!inp)return;
      const m=inp.id.match(/^iv_([a-z0-9]+)/)||inp.id.match(/^el_([a-z0-9]+)_/);if(!m)return;
      const k=m[1],svg=pictoParam(k);if(!svg)return;
      td.insertAdjacentHTML('afterbegin','<span class="guide picParamBox">'+svg+'</span>');td.classList.add('tdParam');
      tr.dataset.famille=FAMILLES[k]||'autre';
      // Unité sous le nom (« °C », « u.pH »…) : repérée pour être affichée plus grande à l'écran
      td.querySelectorAll('.hint,.paramUnit').forEach(h=>{if(h.textContent.trim().length<=14)h.classList.add('uniteParam')});
      // Tableau EL : libellé abrégé « T (°C) » remplacé à l'écran par le nom entier (l'unité est déjà dessous) ;
      // le libellé d'origine reste dans le formulaire pour la fiche imprimée
      const t=[...td.childNodes].find(n=>n.nodeType===3&&n.nodeValue.trim());
      if(t&&NOMS_ENTIERS[k]){const court=document.createElement('span');court.className='nomCourt';court.textContent=t.nodeValue;t.replaceWith(court);
        court.insertAdjacentHTML('afterend','<b class="guide nomLong">'+NOMS_ENTIERS[k]+'</b>')}
    });
  }

  // ---------- Légende du schéma : symboles dessinés à la place de la capture ----------
  function legende(){
    const ref=document.querySelector('.legendReference');if(!ref||ref.querySelector('.legendeSymboles')||!window.LEGENDE_SCHEMA)return;
    ref.insertAdjacentHTML('beforeend','<ul class="guide legendeSymboles" aria-label="Légende du schéma">'+
      LEGENDE_SCHEMA.map(l=>'<li>'+l.svg+'<span>'+l.texte+'</span></li>').join('')+'</ul>');
  }

  // ---------- Écart GPS théorique ↔ terrain : schéma orienté (nord en haut) ----------
  const DIRS=['au nord','au nord-est','à l’est','au sud-est','au sud','au sud-ouest','à l’ouest','au nord-ouest'];
  window.ecartIllustre=function(theo,terrain,d){
    const box=$('distanceBox');if(!box)return;
    let el=box.querySelector('.ecartSchema');
    if(!theo||!terrain){if(el)el.remove();box.classList.remove('ecartOk','ecartHors');return}
    if(!el){el=document.createElement('div');el.className='guide ecartSchema';box.querySelector('.metric')?.after(el)}
    const dx=terrain[0]-theo[0],dy=terrain[1]-theo[1];if(d==null)d=Math.hypot(dx,dy);
    const max=Number(typeof custom!=='undefined'&&custom.qualityConfig?.gpsMaxDeviationM)||1000,ok=d<=max;
    const ang=Math.atan2(dx,dy),R=48,cx=70,cy=64; // R : longueur fixe, seul le sens compte sur le schéma
    const px=d<0.5?cx:cx+Math.sin(ang)*R,py=d<0.5?cy:cy-Math.cos(ang)*R;
    const dir=DIRS[Math.round(((ang*180/Math.PI)+360)%360/45)%8];
    const txt=d<0.5?'Point terrain confondu avec le point théorique':'Point terrain à '+(d<10?d.toFixed(1):Math.round(d))+' m '+dir+' du point théorique';
    el.innerHTML='<svg viewBox="0 0 140 128" class="ecartSvg" role="img" aria-label="'+txt+'">'
      +'<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" class="ecartAnneau"/>'
      +'<path d="M10 18V6M6 10l4-4 4 4" class="ecartNord"/><text x="10" y="30" text-anchor="middle" class="ecartN">N</text>'
      +'<path d="M'+(cx-8)+' '+cy+'h16M'+cx+' '+(cy-8)+'v16" class="ecartTheo"/><circle cx="'+cx+'" cy="'+cy+'" r="4.5" class="ecartTheo"/>'
      +(d<0.5?'':'<path d="M'+cx+' '+cy+'L'+px.toFixed(1)+' '+py.toFixed(1)+'" class="ecartTrait"/>')
      +'<g transform="translate('+px.toFixed(1)+' '+py.toFixed(1)+')"><path d="M0 0c-3.5-4.5-7-8-7-11.5a7 7 0 0 1 14 0C7-8 3.5-4.5 0 0z" class="ecartPin"/><circle cx="0" cy="-11.5" r="2.4" fill="#fff"/></g>'
      +'</svg><div class="ecartTexte"><b>'+txt+'</b>'
      +'<span class="ecartLeg"><i class="lgTheo"></i>Point théorique (station) <i class="lgTerrain"></i>Point terrain (GPS)</span>'
      +'<span class="ecartStatut">'+(ok?'Dans la tolérance':'Au-delà de la tolérance')+' de '+max+' m</span></div>';
    box.classList.toggle('ecartOk',ok);box.classList.toggle('ecartHors',!ok);
  };

  // ---------- Clavier ----------
  // Pavé décimal sur les nombres, sauf valeurs qui peuvent être négatives (potentiel redox, températures de la
  // glacière) : le pavé décimal d'iOS n'a pas de signe moins ;
  // touche « Suivant » : passe à la case de saisie suivante dans l'ordre affiché, « OK » sur la dernière
  const TEXTE=new Set(['text','number','search','tel','email','url']);
  const NEGATIF=/redox|^temp(Departure|Reception)$/i;
  const caseTexte=e=>e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&TEXTE.has(e.type));
  function casesTexte(){
    const l=CARDS.map($).filter(c=>c&&shown(c)).flatMap(c=>[...c.querySelectorAll('input,textarea')])
      .filter(e=>caseTexte(e)&&!e.readOnly&&!e.disabled&&!e.closest('.guide')&&shown(e))
      .map(e=>({e,r:e.getBoundingClientRect()}));
    l.sort((a,b)=>Math.abs(a.r.top-b.r.top)>4?a.r.top-b.r.top:a.r.left-b.r.left);
    return l.map(x=>x.e);
  }
  function clavier(){
    const l=casesTexte();
    l.forEach((e,i)=>{
      if(e.type==='number'&&!e.hasAttribute('inputmode')&&!NEGATIF.test(e.id))e.setAttribute('inputmode','decimal');
      if(e.tagName==='INPUT')e.setAttribute('enterkeyhint',i<l.length-1?'next':'done');
    });
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing||e.defaultPrevented||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey)return;
    const t=e.target;if(!(t instanceof HTMLInputElement)||!caseTexte(t)||!t.closest(CARDS.map(c=>'#'+c).join(',')))return;
    const l=casesTexte(),i=l.indexOf(t);if(i<0)return;
    e.preventDefault();
    if(l[i+1])l[i+1].focus();else t.blur(); // dernière case : le clavier se ferme
  });

  // ---------- En-tête et barre du bas ----------
  // Onglets collés juste sous l'en-tête, quelle que soit sa hauteur (elle change avec la largeur et la pastille
  // de sauvegarde) ; hauteurs reprises par les marges de défilement de la page
  function mesurerChrome(){
    const top=document.querySelector('.top'),tabs=document.querySelector('.tabs'),bar=$('bar');if(!top)return;
    const ht=top.offsetHeight,collants=tabs&&getComputedStyle(tabs).position==='sticky';
    if(collants&&tabs.style.top!==ht+'px')tabs.style.top=ht+'px';
    const r=document.documentElement.style;
    // Onglets comptés : ils restent collés sur les premiers chapitres de la fiche (même bloc de page)
    r.setProperty('--haut-chrome',(ht+(collants?tabs.offsetHeight:0))+'px');
    r.setProperty('--haut-barre',(bar&&shown(bar)?bar.offsetHeight:0)+'px');
  }
  if(window.ResizeObserver)document.addEventListener('DOMContentLoaded',()=>{
    const ro=new ResizeObserver(mesurerChrome);['.top','.tabs','#bar'].forEach(q=>{const el=document.querySelector(q);if(el)ro.observe(el)});
  });
  window.addEventListener('resize',mesurerChrome);

  // ---------- Rafraîchissement ----------
  let prevu=0;
  function rafraichir(){
    if(prevu)return;
    // (minuterie et non requestAnimationFrame : le compteur doit rester juste même page masquée)
    prevu=setTimeout(()=>{
      prevu=0;
      if(!st().station&&reprise)finReprise();
      intertitres();conditions();choixRapides();pictosParametres();stationVedette();titresIllustres();sessionBoutons();rechercheStation();conductiviteUnique();moyennesTurbidite();legende();clavier();mesurerChrome();
      dernierBilan=bilan();compteurs(dernierBilan);majBouton(dernierBilan);marquerVides(dernierBilan);boutonVides();
    },30);
  }
  document.addEventListener('input',rafraichir,true);
  document.addEventListener('change',e=>{
    // Une valeur reprise que l'agent modifie n'est plus « à vérifier »
    if(e.isTrusted&&e.target?.classList?.contains('repris'))e.target.classList.remove('repris');
    if(e.isTrusted&&e.target?.closest?.('#preleveurs'))$('preleveurs')?.classList.remove('repris');
    rafraichir();
  },true);
  document.addEventListener('click',rafraichir,true);
  // Valeurs chargées par programme (fiche rouverte, brouillon, photo ajoutée…) : sans événement, d'où ce relais
  setInterval(()=>{if($('new')?.classList.contains('active'))rafraichir()},1500);
  // Nouvelle fiche : reprise après le choix de la station par l'agent (jamais à l'ouverture d'une fiche ou d'un brouillon)
  document.addEventListener('change',e=>{if(e.isTrusted&&e.target?.id==='station'&&!st().editing)setTimeout(reprendre,150)});
  document.addEventListener('DOMContentLoaded',rafraichir);
  rafraichir();

  // Pour le contrôle avant enregistrement (js/terrain.js)
  window.ficheGuidage={
    incomplets(){
      dernierBilan=bilan();
      return dernierBilan.filter(c=>c.ok<c.total).map(c=>({
        titre:c.card.querySelector(':scope > h2')?.textContent.trim()||'',
        reste:c.total-c.ok,
        ids:c.unites.filter(u=>!u.ok).map(u=>u.id||u.el.id).filter(Boolean)
      }));
    },
    rafraichir,
    reprendre,
    allerAuSuivant,
    bilan:()=>bilan(), // chapitres affichés et leurs cases (js/saisie-plus.js : barre d'étapes)
    ficheOuverte:()=>ficheOuverte()
  };
})();
