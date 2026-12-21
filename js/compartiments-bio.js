/* Compartiments biologiques : Diatomées, Invertébrés aquatiques (PEZADA / PEZSML) et Ichtyofaune (IPG-G).
 *  - BIO (« Eau dans le cours d'eau ») : Diatomées, IA et Ichtyofaune (le module Biote poissons est dans l'Ichtyofaune) ;
 *  - RCO S1 : Diatomées et IA (questions « rcoDia » / « rcoInv » et références « rcoDiaRef » / « rcoInvRef » conservées).
 * Chaque compartiment s'ouvre par une question Oui / Non ; « Non » masque la partie sans effacer ce qui est saisi.
 * Les questions ne sont proposées que pour les compartiments prévus au programme de l'année (Données → Import
 * programme de marché) ; sans programme importé pour la station, elles sont toutes proposées.
 * Tableaux à lignes variables (substrats Diat, surbers, espèces, mailles, profondeurs des filets) : enregistrés en
 * JSON dans des champs cachés de la rubrique 6 (collectSpecific les reprend comme les autres champs).
 * Rubrique 7 : « Compléments pour les compartiments réalisés » (#compSite), affichés seulement pour les compartiments
 * réalisés. Le CRT reprend une section par compartiment (window.compBio.crtPages). */
(function(){
  const $=id=>document.getElementById(id);
  const Q=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const radio=n=>document.querySelector('input[type=radio][name="'+n+'"]:checked')?.value||'';
  const num=s=>{const n=parseFloat(String(s??'').replace(',','.'));return Number.isFinite(n)?n:NaN};
  const fr=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('fr-FR',{maximumFractionDigits:d}):'';
  const jsonVal=(id,def)=>{try{const v=JSON.parse($(id)?.value||'');return v??def}catch(e){return def}};
  const setJson=(id,v)=>{const e=$(id);if(e)e.value=JSON.stringify(v)};

  // ---------- Listes ----------
  const L={
    saison:['Grande saison sèche','Petite saison des pluies','Petit été de mars','Grande saison des pluies'],
    materiel:['Brosse à dents','Couteau, scalpel','Autre'],
    fixateur:['Éthanol','Formol','Autre'],
    support:['Plaque de plexiglas','Plaque de carrelage','Autre'],
    typeCE:['Petit cours d’eau (crique)','Grand cours d’eau','Autre'],
    motif:['Perte','Vol','Crue','Exondé','Autre'],
    sedSos:['Absence','Faible','Moyen','Fort'],
    marnage:['Oui','Non','Inconnu'],
    trace:['Sinueux','Recalibré','Rectiligne','Méandres','Île'],
    depot:['Absence','Littoral','Général','Colmatage','Litière'],
    granulo:['Limon, vase','Sable','Graviers','Cailloux','Pierres, galets','Blocs','Dalles'],
    vitesse:['< 5','5–25','25–75','75–150','> 150'],
    facies:['Chenal lentique','Chenal lotique','Plat lentique','Plat courant','Radier','Rapide','Fosse']
  };
  const ESPECES=['Chevaine','Barbeau fluviatile','Gardon','Brème commune','Perche','Truite (pour les lacs)'];
  const MAILLES='15,20,25,30,35';
  const PHY=[['t','T (°C)'],['ph','pH'],['o2mg','O₂ (mg/L)'],['o2pc','O₂ (%)'],['cond','Cond. (µS/cm)'],['turb','Turb. (NTU)']];
  const PHY_LONG={t:'T (°C)',ph:'pH',o2mg:'O₂ (mg/L)',o2pc:'O₂ (%)',cond:'Conductivité (µS/cm)',turb:'Turbidité (NTU)'};
  const INSITU={t:'temp',ph:'ph',o2mg:'o2mg',o2pc:'o2pc',cond:'cond',turb:'turb'};
  const ROWS_PHY=Object.keys(PHY_LONG).map(k=>[k,PHY_LONG[k]]);
  // Tableaux par passage : [clé, libellé, colonnes concernées (toutes si absent), type]
  const DIA_COLS=[['p','Pose'],['s','Seconde pose'],['r','Relève (6 sem.)']];
  const DIA_ROWS=[['date','Date',null,'date'],['heure','Heure',null,'time'],['op','Opérateur'],...ROWS_PHY,['ombre','Ombrage'],['berge','Distance à la berge (m)'],
    ['prof','Profondeur (cm)'],['vit','Vitesse (cm/s)'],['retrouves','Supports retrouvés',[2]],['grattage','Matériel de grattage',[2]],['fix','Fixateur',[2]],['double','Double prélèvement',[2]]];
  const SML_COLS=[['p','Pose'],['r','Relève (3 sem.)'],['r1','Repose 1'],['r2','Repose 2']];
  const PRD=[0,2,3];
  const SML_ROWS=[['date','Date',null,'date'],['heure','Heure',null,'time'],['op','Poseur / releveur'],...ROWS_PHY,['ombre','Ombrage',PRD],['berge','Distance à la berge (m)',PRD],
    ['prof','Profondeur (cm)',PRD],['larg','Largeur (m)',PRD],['v1','Vitesse N1 (cm/s)',PRD],['v3','Vitesse N3 (cm/s)',PRD],['v4','Vitesse N4 (cm/s)',PRD],['v5','Vitesse N5 (cm/s)',PRD],['sos','Dispositif S.O.S. (n°)',PRD]];
  // Colonne « Pose » : faite pendant cette visite, elle reprend la fiche au lieu d'une nouvelle saisie
  const AUTO={date:'date de la fiche',heure:'heure de début',op:'préleveurs',t:'mesures in situ',ph:'mesures in situ',o2mg:'mesures in situ',o2pc:'mesures in situ',cond:'mesures in situ',turb:'mesures in situ',larg:'largeur (rubrique 7)'};
  const IA_SUB=[['Organiques',[['bryo','Bryophytes'],['sperma','Spermaphytes immergés'],['podo','Podostémacées (salade coumarou)',1],['racin','Tapis racinaire'],['litiere','Litière'],['branch','Branchages, racines'],['embacle','Embâcles'],['algue','Algues']]],
    ['Minéraux',[['blocs','Blocs (> 250 mm)'],['pierres','Pierres, galets (25–250 mm)'],['graviers','Graviers (2–25 mm)'],['sable','Sable (< 2 mm)'],['laterite','Latérite, cuirasse',1],['vase','Vases, limons'],['dalles','Dalles, argiles']]]];
  const VCL=['< 5','5–25','25–75','75–150','> 150'];
  const POINTS=['Rive gauche','2','Milieu','4','Rive droite'];

  // ---------- Contexte : réseau, station, programme de l'année ----------
  let ctx=null; // {net:'BIO'|'RCO', q:{diat,ia,ichtyo}, code:{diat,ia}}
  const year=()=>String($('date')?.value||'').slice(0,4)||String(new Date().getFullYear());
  const vrai=v=>{const s=String(v??'').trim().toLowerCase();return !!s&&!/^(non|n|0|no|false|-|—|–)$/.test(s)};
  function programme(code,annee,net){
    const rows=((typeof custom!=='undefined'&&custom.programme)||[]).filter(p=>String(p.code||'').trim()===String(code||'').trim()&&String(p.annee||'').trim()===String(annee));
    return rows.find(p=>!p.reseau||String(p.reseau).toUpperCase().includes(net))||null;
  }
  function stationCode(){const s=typeof getStation==='function'?getStation():null;return s?.code||s?.code_bss||s?.nom||''}
  function isFishStation(){const s=typeof getStation==='function'?getStation():null;if(!s||typeof DATA==='undefined')return false;return (DATA.BIO_FISH||[]).some(x=>(x.code||x.code_bss||x.nom)===(s.code||s.code_bss||s.nom))}
  function prevu(){
    const p=programme(stationCode(),year(),ctx.net);
    if(!p)return {prog:null,diat:true,ia:true,ichtyo:ctx.net==='BIO'&&isFishStation(),saDiat:true,pezsml:true};
    return {prog:p,diat:vrai(p.diat),ia:vrai(p.ia),ichtyo:ctx.net==='BIO'&&vrai(p.ichtyo),saDiat:vrai(p.saDiat),pezsml:vrai(p.pezsml)};
  }

  // ---------- Briques de formulaire ----------
  const yesNo=n=>`<div class="radioGrid"><label class="radio"><input type="radio" name="${n}" value="Oui"> Oui</label><label class="radio"><input type="radio" name="${n}" value="Non"> Non</label></div>`;
  const inp=(id,label,attrs='')=>`<div class="field"><label>${label}</label><input id="${id}" ${attrs}></div>`;
  function sel(id,label,opts){
    const autre=opts.includes('Autre');
    return `<div class="field"><label>${label}</label><select id="${id}"${autre?' data-autre="1"':''}><option value="">— sélectionner —</option>${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select></div>`+
      (autre?`<div class="field compAutre hide" data-autre-de="${id}"><label>${label} — autre, à préciser <span class="compOblig">*</span></label><input id="${id}Autre" placeholder="Obligatoire"></div>`:'');
  }
  function passTable(prefix,cols,rows){
    return `<div class="compScroll"><table class="table compPass"><thead><tr><th></th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(([k,lab,only,type])=>`<tr><td><b>${lab}</b></td>${cols.map((c,j)=>{
      if(only&&!only.includes(j))return '<td class="compNa"></td>';
      if(j===0&&AUTO[k])return `<td class="compAuto" title="Repris automatiquement de la fiche">= ${AUTO[k]}</td>`;
      return `<td><input id="${prefix}_${k}_${c[0]}"${type?` type="${type}"`:(/^(op|grattage|fix|double)$/.test(k)?'':' inputmode="decimal"')} aria-label="${esc(lab+' — '+c[1])}"></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const phyTable=prefix=>`<div class="compScroll"><table class="table compPhy"><tbody>${[[0,1,2],[3,4,5]].map(ix=>`<tr>${ix.map(i=>`<th>${PHY[i][1]}</th>`).join('')}</tr><tr>${ix.map(i=>`<td><input id="${prefix}_${PHY[i][0]}" inputmode="decimal" aria-label="${PHY[i][1]}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  // ---------- Rubrique 6 ----------
  function diatHtml(){
    return `<div class="compPart compOpt" data-part="diat"><div class="bioModuleTitle">Module Diatomées</div>
      <div class="grid2">
        <div class="field compReq"><label>Code échantillon Diatomées</label><input id="${ctx.code.diat}" placeholder="saisi à la main"></div>
        ${sel('diaSaison','Saison',L.saison)}${sel('diaMateriel','Matériel',L.materiel)}
        <div class="field"><label>Double prélèvement</label>${yesNo('diaDouble')}</div>
        ${sel('diaFixateur','Fixateur',L.fixateur)}${inp('diaProf','Profondeur de l’eau (cm)','inputmode="decimal"')}
      </div>
      <div class="hint">Ombrage et distance à la berge : ceux de « 7 · Conditions du site » (SANDRE 1415).</div>
      <h3>Substrats prélevés</h3>
      <table class="table compEdit" id="diaSubTable"><thead><tr><th>Substrat prélevé (SANDRE)</th><th>Nombre</th><th></th></tr></thead><tbody></tbody></table>
      <input type="hidden" id="diaSubJson"><button type="button" class="btn ghost small compAdd" data-add="diaSubJson">+ Ajouter un substrat</button>
      <div class="field compSaQ" style="margin-top:10px"><label>Substrats artificiels posés ?</label>${yesNo('diaSA')}</div>
      <div data-sub="diaSA">
        <div class="banner info">Même fiche : la pose est saisie à la visite, puis on rouvre la fiche pour la seconde pose (si besoin) et la relève à 6 semaines.</div>
        <div class="grid2">${sel('diaSupport','Type de support',L.support)}${inp('diaNbSupports','Nombre de supports posés','inputmode="numeric"')}</div>
        <div class="compPair">${inp('diaX','X du dispositif (RGFG95 / UTM22N)','inputmode="decimal"')}${inp('diaY','Y du dispositif (RGFG95 / UTM22N)','inputmode="decimal"')}</div>
        ${passTable('diaP',DIA_COLS,DIA_ROWS)}
        <div class="grid2">${sel('diaMotif','Motif de la seconde pose',L.motif)}<div class="field"><label>Commentaires Diatomées</label><textarea id="diaCom"></textarea></div></div>
      </div></div>`;
  }
  function iaHtml(){
    const cols=Array.from({length:10},(_,i)=>i+1);
    return `<div class="compPart compOpt" data-part="ia"><div class="bioModuleTitle">Module Invertébrés aquatiques — PEZADA</div>
      <div class="grid2"><div class="field compReq"><label>Code échantillon IA</label><input id="${ctx.code.ia}" placeholder="saisi à la main"></div>${sel('iaTypeCE','Type de cours d’eau',L.typeCE)}</div>
      <h3>Description du prélèvement</h3>
      <div class="compScroll"><table class="table"><thead><tr><th></th>${cols.map(i=>`<th>${i}</th>`).join('')}</tr></thead><tbody>${[['Lpb','Lpb (m)'],['Lm','Lm (m)']].map(([k,l])=>`<tr><td><b>${l}</b></td>${cols.map(i=>`<td><input id="ia${k}${i}" inputmode="decimal" aria-label="${l} ${i}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="grid2" style="margin-top:8px">
        ${inp('iaLpbMoy','Lpb moyenne (m)','class="readonly" readonly')}${inp('iaLmMoy','Lm moyenne (m)','class="readonly" readonly')}
        ${inp('iaCoef','Coefficient longueur / Lpb','inputmode="decimal" placeholder="12 (8 ≤ Lpb < 25)"')}${inp('iaLong','Longueur du site (m)','class="readonly" readonly')}
        ${inp('iaSurf','Surface au miroir (m²)','class="readonly" readonly')}${inp('iaSurfP','Surfaces 10 % · 5 % · 1 % (m²)','class="readonly" readonly')}
        ${inp('iaTotPc','Total des % estimés','class="readonly" readonly')}
      </div>
      <h3>Substrats — % estimé et nombre de prélèvements par classe de vitesse (cm/s)</h3>
      <div class="compScroll"><table class="table" id="iaSubTable"><thead><tr><th>Substrat</th><th>% estimé</th>${VCL.map(v=>`<th>${esc(v)}</th>`).join('')}</tr></thead><tbody>${IA_SUB.map(([fam,l])=>`<tr><th colspan="7">${fam}</th></tr>`+l.map(([k,s,g])=>`<tr><td><b>${esc(s)}</b>${g?' <span class="sandreCode">Guyane</span>':''}</td><td><input id="iaS_${k}_pc" inputmode="decimal" data-pc aria-label="${esc(s)} — %"></td>${VCL.map((v,i)=>`<td><input id="iaS_${k}_v${i+1}" inputmode="numeric" aria-label="${esc(s+' — '+v)}"></td>`).join('')}</tr>`).join('')).join('')}</tbody></table></div>
      <div class="field compSmlQ" style="margin-top:10px"><label>PEZSML — substrats artificiels S.O.S. posés ?</label>${yesNo('iaSml')}</div>
      <div data-sub="iaSml">
        <div class="banner info">Une colonne par passage ; on rouvre la même fiche à chaque passage. Les cases hachurées ne concernent pas ce passage.</div>
        ${passTable('smlP',SML_COLS,SML_ROWS)}
        <h3>Relève (3 semaines) — prélèvements au surber</h3>
        <table class="table compEdit" id="smlSurbTable"><thead><tr><th>Surber</th><th>Type de substrat</th><th>Classe de vitesse (cm/s)</th><th></th></tr></thead><tbody></tbody></table>
        <input type="hidden" id="smlSurbJson"><button type="button" class="btn ghost small compAdd" data-add="smlSurbJson">+ Ajouter un surber</button>
        <div class="grid2" style="margin-top:8px">${sel('smlSed','Sédiments dans les S.O.S.',L.sedSos)}${inp('smlNbSos','Nombre de S.O.S. retrouvés','inputmode="numeric"')}</div>
        <div class="field"><label>Commentaires PEZSML</label><textarea id="smlCom"></textarea></div>
      </div></div>`;
  }
  function bioteHtml(){
    return `<div class="bioModuleTitle">Module Biote (poissons)</div>
      <div class="banner info">Même activité que l’ichtyofaune : conditionnement et transport du lot. Opérateurs = préleveurs de la fiche, météo = rubrique 7.</div>
      <div class="compCompact">
        ${inp('fishLot','Identification du lot (référence unique)')}${inp('fishMethod','Méthode de capture employée')}
        ${inp('fishCold','Date / heure mise en enceinte réfrigérée','type="datetime-local"')}${inp('fishTemp','Température de stockage (°C)','inputmode="decimal"')}
        ${inp('fishStorage','Durée de stockage dans l’enceinte')}${inp('fishColdSend','Date / heure mise en enceinte réfrigérée pour envoi au laboratoire','type="datetime-local"')}
        ${inp('fishSend','Date / heure d’envoi au laboratoire','type="datetime-local"')}${inp('fishLab','Date / heure d’arrivée au laboratoire','type="datetime-local"')}
        ${inp('fishWeight','Poids frais total du lot (g)','inputmode="decimal"')}${inp('fishOtherInfo','Autres informations utiles')}
      </div>
      <h3>Échantillon composite monospécifique — individus (taille / poids)</h3>
      <div class="hint">Poids total minimal du lot : 800 g (préférablement 1 kg). La liste des espèces change chaque année : noms modifiables, espèces ajoutables.</div>
      <div class="compPair"><div class="field"><label>Nombre d’individus par espèce</label><input id="fishNbInd" inputmode="numeric" value="10"></div><div class="field"><label>&nbsp;</label><button type="button" class="btn ghost small compAdd" data-add="fishJson">+ Ajouter une espèce</button></div></div>
      <div class="compScroll"><table class="table compEdit" id="fishTable"></table></div><input type="hidden" id="fishJson">
      <div class="field"><label>Remarques concernant les conditions de pêche</label><textarea id="fishObs" placeholder="Conditions météo/hydro défavorables, travaux sur berge, activités nautiques, présence d’animaux, rejets en amont…"></textarea></div>`;
  }
  function ichtyoHtml(){
    const bloc=(p,t,d,h)=>`<div class="compBloc"><h3>${t}</h3><div class="compPair">${inp(p+'D','Date '+d,'type="date"')}${inp(p+'H','Heure '+d,'type="time"')}</div>${phyTable(p)}</div>`;
    return `<div class="compPart compOpt" data-part="ichtyo"><div class="bioModuleTitle">Module Ichtyofaune — IPG-G</div>
      <div class="banner info">Les opérateurs sont les préleveurs saisis au début de la fiche ; la météo est celle de « 7 · Conditions du site ».</div>
      <div class="compDuo">${bloc('ichPose','Pose des filets (soir)','de pose')}${bloc('ichRel','Relève des filets (matin)','de relève')}</div>
      <h3>Filets maillants</h3>
      <div class="compPair">${inp('ichNbBat','Nombre de batteries','inputmode="numeric"')}${inp('ichDuree','Durée de pose','class="readonly" readonly')}</div>
      <div class="field"><label>Mailles (mm) — choix du prestataire</label><div class="chips" id="ichMaillesChips"></div><input type="hidden" id="ichMailles"></div>
      <div class="compScroll"><table class="table" id="ichProfTable"></table></div><input type="hidden" id="ichProfJson">
      <h3>Courant et profondeur en 5 points</h3>
      <div class="compScroll"><table class="table"><thead><tr><th></th>${POINTS.map(p=>`<th>${p}</th>`).join('')}</tr></thead><tbody>
        ${[['ichC','Courant (s/m)'],['ichPr','Profondeur (m)']].map(([k,l])=>`<tr><td><b>${l}</b></td>${POINTS.map((p,i)=>`<td><input id="${k}${i+1}" inputmode="decimal" aria-label="${l} — ${p}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${bioteHtml()}</div>`;
  }
  function html(opts){
    ctx={net:opts.net,q:opts.net==='RCO'?{diat:'rcoDia',ia:'rcoInv',ichtyo:''}:{diat:'bioDia',ia:'bioIa',ichtyo:'bioIchtyo'},code:opts.net==='RCO'?{diat:'rcoDiaRef',ia:'rcoInvRef'}:{diat:'diaCode',ia:'iaCode'}};
    const p=prevu();
    const prog=p.prog?`<div class="banner info" id="compProg">Programme ${esc(year())}${p.prog.prestataire?' — '+esc(p.prog.prestataire):''} : ${['diat','ia','ichtyo'].filter(k=>p[k]).map(k=>({diat:'Diatomées',ia:'Invertébrés aquatiques',ichtyo:'Ichtyofaune'})[k]).join(', ')||'aucun compartiment biologique prévu'}.</div>`:'';
    return `<div id="compBio" data-net="${ctx.net}"><div class="bioModuleTitle">Compartiments biologiques</div>${prog}
      <div class="grid2"><div class="field compOpt"><label>Code étude <span class="sandreCode">proposé, modifiable</span></label><input id="codeEtude"></div></div>
      <div class="grid2">
        <div class="field" data-q="diat"><label>Diatomées réalisées ?</label>${yesNo(ctx.q.diat)}</div>
        <div class="field" data-q="ia"><label>Invertébrés aquatiques réalisés ?</label>${yesNo(ctx.q.ia)}</div>
        ${ctx.net==='BIO'?`<div class="field" data-q="ichtyo"><label>Ichtyofaune réalisée ?</label>${yesNo(ctx.q.ichtyo)}</div>`:''}
      </div>
      <div data-any="ia ichtyo" class="compOpt"><h3>Coordonnées du site (RGFG95 / UTM22N) <span class="sandreCode">communes IA et Ichtyofaune</span></h3>
        <div class="compQuad">${inp('siteXAmont','X amont','inputmode="decimal"')}${inp('siteYAmont','Y amont','inputmode="decimal"')}${inp('siteXAval','X aval','inputmode="decimal"')}${inp('siteYAval','Y aval','inputmode="decimal"')}</div></div>
      ${diatHtml()}${iaHtml()}${ctx.net==='BIO'?ichtyoHtml():''}</div>`;
  }

  // ---------- Rubrique 7 : compléments ----------
  function siteHtml(){
    const chips=(id,opts,mode)=>`<div class="chips compChips" data-for="${id}" data-mode="${mode}">${opts.map(o=>`<button type="button" class="chip" data-v="${esc(o)}">${picChip(o)}<span>${esc(o)}</span></button>`).join('')}</div><input type="hidden" id="${id}">`;
    return `<div class="bioModuleTitle">Compléments pour les compartiments réalisés</div>
      <div class="grid2">
        <div class="field" data-c="diat">${sel('cmpMarnage','Marnage, amplitude<span class="sandreCode">Diat</span>',L.marnage).replace(/<div class="field">/,'').replace(/<\/div>$/,'')}</div>
        <div class="field" data-c="diat">${sel('cmpTrace','Tracé du lit<span class="sandreCode">Diat</span>',L.trace).replace(/<div class="field">/,'').replace(/<\/div>$/,'')}</div>
      </div>
      <div class="field" data-c="diat ia"><label>Dépôt sur le fond<span class="sandreCode">Diat · IA — plusieurs choix</span></label>${chips('cmpDepot',L.depot,'multi')}</div>
      <div class="field" data-c="diat"><label>Granulométrie dominante<span class="sandreCode">Diat — touchez dans l’ordre (rang)</span></label>${chips('cmpGranulo',L.granulo,'rang')}</div>
      <div class="field" data-c="diat"><label>Vitesse du courant (cm/s)<span class="sandreCode">Diat — rang</span></label>${chips('cmpVitesse',L.vitesse,'rang')}</div>
      <div class="field" data-c="diat ia ichtyo"><label>Faciès d’écoulement (Malavoi)<span class="sandreCode">Diat · IA · Ichtyo — rang</span></label>${chips('cmpFacies',L.facies,'rang')}</div>`;
  }
  // Pictogrammes des pastilles (même dessin que l'appli : trait 1.75, viewBox 24)
  const G='fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
  const fl=n=>'<path d="'+Array.from({length:n},(_,i)=>'M'+(3+i*(16/n))+' 7l4 5-4 5').join('')+'"/>';
  const PIC={
    'Absence':'<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M8.5 9.5l7 7M15.5 9.5l-7 7"/>',
    'Littoral':'<path d="M3 4v16h18"/><path d="M3 12c3 0 4.5 4 7.5 8"/><circle cx="5.5" cy="16.5" r=".9"/><circle cx="7.5" cy="18.6" r=".9"/>',
    'Général':'<path d="M3 4v16h18V4"/><path d="M3 15h18"/><circle cx="7" cy="17.5" r=".9"/><circle cx="12" cy="17.5" r=".9"/><circle cx="17" cy="17.5" r=".9"/>',
    'Colmatage':'<path d="M3 8h18M3 13h18M3 18h18M7.5 8v10M12 8v10M16.5 8v10"/>',
    'Litière':'<path d="M5 19c0-8 5-13.5 14-14-.5 9-6 14-14 14zM5 19l7.5-7.5"/>',
    'Limon, vase':'<path d="M3 15c2-1.3 3.5 1 5.5 0s3.5-1.3 5.5 0 3.5 1.3 5.5 0M5 19.5h14"/><circle cx="9" cy="9" r="1.6"/><circle cx="14" cy="7" r="2"/>',
    'Sable':'<circle cx="6" cy="7" r=".8"/><circle cx="10.5" cy="9" r=".8"/><circle cx="15" cy="6.5" r=".8"/><circle cx="18" cy="11" r=".8"/><circle cx="8" cy="13.5" r=".8"/><circle cx="13" cy="14" r=".8"/><circle cx="17" cy="17" r=".8"/><circle cx="6" cy="18" r=".8"/><circle cx="11" cy="19" r=".8"/>',
    'Graviers':'<circle cx="7" cy="9" r="1.6"/><circle cx="12.5" cy="7" r="1.3"/><circle cx="17" cy="10" r="1.7"/><circle cx="9.5" cy="14.5" r="1.5"/><circle cx="15" cy="15.5" r="1.4"/><circle cx="6" cy="18.5" r="1.3"/><circle cx="18" cy="19" r="1.2"/>',
    'Cailloux':'<circle cx="7.5" cy="8" r="2.8"/><circle cx="16" cy="9" r="2.3"/><circle cx="11.5" cy="16" r="3"/>',
    'Pierres, galets':'<ellipse cx="8" cy="15" rx="5" ry="3.5"/><ellipse cx="16.5" cy="9.5" rx="4" ry="3"/>',
    'Blocs':'<path d="M3 19.5l2-8.5 6.5-3.5 5.5 2 3.5 10z"/>',
    'Dalles':'<path d="M2.5 15l3-5h16l-3 5zM2.5 15v3h16v-3M21.5 10v3l-3 5"/>',
    '< 5':fl(1),'5–25':fl(2),'25–75':fl(3),'75–150':fl(4),'> 150':fl(5),
    'Chenal lentique':'<path d="M3 6h18M3 18h18M6 12h4M14 12h4"/>','Chenal lotique':'<path d="M3 6h18M3 18h18M5 12h12M14 9.5 17 12l-3 2.5"/>',
    'Plat lentique':'<path d="M3 15h18M6 10.5h4M14 10.5h4"/>','Plat courant':'<path d="M3 16h18M4 10.5h12M13 8l3 2.5-3 2.5"/>',
    'Radier':'<path d="M3 13c1.5-2 3 2 4.5 0s3 2 4.5 0 3 2 4.5 0 3 2 4.5 0"/><circle cx="6" cy="18" r="1.2"/><circle cx="12" cy="18.5" r="1.2"/><circle cx="18" cy="18" r="1.2"/>',
    'Rapide':'<path d="M3 6l4 3 4-3 4 3 4-3M3 12l4 3 4-3 4 3 4-3M3 18l4 3 4-3 4 3 4-3"/>',
    'Fosse':'<path d="M2.5 7h4c0 8 2 12.5 5.5 12.5S17.5 15 17.5 7h4"/>'
  };
  function picChip(o){const c=PIC[o];return c?`<span class="guide picChoix compPicChip"><svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><g ${G}>${c}</g></svg></span>`:''}
  function drawChips(){
    Q('#compSite .compChips').forEach(g=>{
      const h=$(g.dataset.for),rang=g.dataset.mode==='rang';
      const vals=String(h?.value||'').split(rang?/\s*>\s*/:/\s*;\s*/).map(s=>s.trim()).filter(Boolean);
      Q('.chip',g).forEach(c=>{const i=vals.indexOf(c.dataset.v);c.classList.toggle('sel',i>=0);c.setAttribute('aria-pressed',i>=0?'true':'false');
        c.querySelector('.compRk')?.remove();if(rang&&i>=0)c.insertAdjacentHTML('beforeend',`<span class="compRk">${i+1}</span>`)});
    });
  }
  function clickChip(c){
    const g=c.closest('.compChips'),h=$(g.dataset.for),rang=g.dataset.mode==='rang';
    let vals=String(h.value||'').split(rang?/\s*>\s*/:/\s*;\s*/).map(s=>s.trim()).filter(Boolean);
    const v=c.dataset.v;vals=vals.includes(v)?vals.filter(x=>x!==v):[...vals,v];
    if(!rang)vals=L.depot.filter(x=>vals.includes(x)); // ordre de la liste pour un choix multiple
    h.value=vals.join(rang?' > ':' ; ');drawChips();
  }

  // ---------- Tableaux à lignes variables ----------
  function drawDiatSub(){
    const t=$('diaSubTable');if(!t)return;let rows=jsonVal('diaSubJson',null);
    if(!Array.isArray(rows)){rows=[['','']];setJson('diaSubJson',rows)}
    t.tBodies[0].innerHTML=rows.map((r,i)=>`<tr><td><input value="${esc(r[0])}" data-json="diaSubJson" data-i="${i}" data-k="0" placeholder="Substrat SANDRE" aria-label="Substrat ${i+1}"></td><td><input value="${esc(r[1])}" data-json="diaSubJson" data-i="${i}" data-k="1" inputmode="numeric" aria-label="Nombre ${i+1}"></td><td>${rows.length>1?`<button type="button" class="compDel" data-del="diaSubJson" data-i="${i}" aria-label="Retirer le substrat ${i+1}">×</button>`:''}</td></tr>`).join('');
  }
  function drawSurb(){
    const t=$('smlSurbTable');if(!t)return;let rows=jsonVal('smlSurbJson',null);
    if(!Array.isArray(rows)){rows=[['',''],['','']];setJson('smlSurbJson',rows)}
    t.tBodies[0].innerHTML=rows.map((r,i)=>`<tr><td><b>Surber ${i+1}</b></td><td><input value="${esc(r[0])}" data-json="smlSurbJson" data-i="${i}" data-k="0" aria-label="Surber ${i+1} — substrat"></td><td><input value="${esc(r[1])}" data-json="smlSurbJson" data-i="${i}" data-k="1" aria-label="Surber ${i+1} — classe de vitesse"></td><td>${rows.length>1?`<button type="button" class="compDel" data-del="smlSurbJson" data-i="${i}" aria-label="Retirer le surber ${i+1}">×</button>`:''}</td></tr>`).join('');
  }
  const nbInd=()=>Math.max(1,Math.min(30,parseInt($('fishNbInd')?.value)||10));
  function drawFish(){
    const t=$('fishTable');if(!t)return;let rows=jsonVal('fishJson',null);
    if(!Array.isArray(rows)){rows=ESPECES.map(sp=>({sp,t:[],p:[]}));setJson('fishJson',rows)}
    const n=nbInd();
    t.innerHTML=`<thead><tr><th>Espèce</th>${Array.from({length:n},(_,i)=>`<th>Ind.${i+1}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td><input class="compSp" value="${esc(r.sp)}" data-json="fishJson" data-i="${i}" data-k="sp" placeholder="Espèce" aria-label="Espèce ${i+1}"></td>${Array.from({length:n},(_,j)=>`<td><input value="${esc((r.t||[])[j])}" data-json="fishJson" data-i="${i}" data-k="t" data-j="${j}" placeholder="mm" inputmode="decimal" aria-label="${esc((r.sp||'Espèce')+' — ind. '+(j+1)+' taille')}"><input value="${esc((r.p||[])[j])}" data-json="fishJson" data-i="${i}" data-k="p" data-j="${j}" placeholder="g" inputmode="decimal" aria-label="${esc((r.sp||'Espèce')+' — ind. '+(j+1)+' poids')}"></td>`).join('')}<td><button type="button" class="compDel" data-del="fishJson" data-i="${i}" aria-label="Retirer l’espèce ${esc(r.sp||i+1)}">×</button></td></tr>`).join('')}</tbody>`;
  }
  const mailles=()=>String($('ichMailles')?.value||'').split(/[;,]/).map(s=>s.trim()).filter(Boolean);
  const nbBat=()=>Math.max(1,Math.min(8,parseInt($('ichNbBat')?.value)||1));
  function drawMailles(){
    const box=$('ichMaillesChips');if(!box)return;
    if(!$('ichMailles').value)$('ichMailles').value=MAILLES;
    box.innerHTML=mailles().map((m,i)=>`<button type="button" class="chip sel" data-maille="${i}" aria-label="Retirer la maille ${esc(m)} mm">${esc(m)} mm ×</button>`).join('')+
      `<span class="compMailleAdd"><input class="compMailleNew" inputmode="numeric" placeholder="mm" aria-label="Nouvelle maille (mm)"><button type="button" class="chip" data-maille-add="1">+ maille</button></span>`;
    const t=$('ichProfTable'),prof=jsonVal('ichProfJson',{})||{},nb=nbBat();
    t.innerHTML=`<thead><tr><th rowspan="2">Maille</th>${Array.from({length:nb},(_,i)=>`<th colspan="3" class="compCenter">Batterie ${i+1} — profondeur (m)</th>`).join('')}</tr><tr>${'<th>Déb.</th><th>Mil.</th><th>Fin</th>'.repeat(nb)}</tr></thead><tbody>${mailles().map(m=>`<tr><td><b>${esc(m)} mm</b></td>${Array.from({length:nb},(_,b)=>[0,1,2].map(j=>`<td><input inputmode="decimal" data-prof="${esc(m)}|${b+1}" data-j="${j}" value="${esc((prof[m+'|'+(b+1)]||[])[j])}" aria-label="${esc('Maille '+m+' — batterie '+(b+1)+' — '+['début','milieu','fin'][j])}"></td>`).join('')).join('')}</tr>`).join('')}</tbody>`;
  }

  // ---------- Calculs ----------
  function calcIa(){
    if(!$('iaLpbMoy'))return;
    const m=k=>{const v=Array.from({length:10},(_,i)=>num($('ia'+k+(i+1))?.value)).filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:NaN};
    const lpb=m('Lpb'),lm=m('Lm'),k=Number.isFinite(num($('iaCoef').value))?num($('iaCoef').value):12;
    const long=lpb*k,surf=long*lm;
    $('iaLpbMoy').value=fr(lpb,2);$('iaLmMoy').value=fr(lm,2);$('iaLong').value=fr(long,1);$('iaSurf').value=fr(surf,0);
    $('iaSurfP').value=Number.isFinite(surf)?[.1,.05,.01].map(p=>fr(surf*p,1)).join(' · '):'';
    const pcs=Q('#iaSubTable input[data-pc]').map(x=>num(x.value)).filter(Number.isFinite),tot=pcs.reduce((a,b)=>a+b,0);
    $('iaTotPc').value=pcs.length?fr(tot,1)+' %':'';
    $('iaTotPc').classList.toggle('compPasCent',pcs.length>0&&Math.abs(tot-100)>0.5);
  }
  function calcDuree(){
    const e=$('ichDuree');if(!e)return;
    const a=new Date(($('ichPoseD').value||'')+'T'+($('ichPoseH').value||'')),b=new Date(($('ichRelD').value||'')+'T'+($('ichRelH').value||'')),mn=(b-a)/6e4;
    e.value=Number.isFinite(mn)&&mn>0?Math.floor(mn/60)+' h '+String(Math.round(mn%60)).padStart(2,'0'):'';
  }

  // ---------- Affichage selon les réponses ----------
  function on(){
    if(!ctx||!$('compBio'))return {diat:false,ia:false,ichtyo:false};
    return {diat:radio(ctx.q.diat)==='Oui',ia:radio(ctx.q.ia)==='Oui',ichtyo:!!ctx.q.ichtyo&&radio(ctx.q.ichtyo)==='Oui'};
  }
  function sync(){
    const o=on(),box=$('compBio');
    if(box){
      const p=prevu();
      Q('[data-q]',box).forEach(f=>{const k=f.dataset.q;f.classList.toggle('hide',!(p[k]||radio(ctx.q[k])==='Oui'))});
      Q('.compSaQ',box).forEach(f=>f.classList.toggle('hide',!(p.saDiat||radio('diaSA')==='Oui')));
      Q('.compSmlQ',box).forEach(f=>f.classList.toggle('hide',!(p.pezsml||radio('iaSml')==='Oui')));
      Q('[data-part]',box).forEach(x=>x.classList.toggle('hide',!o[x.dataset.part]));
      Q('[data-any]',box).forEach(x=>x.classList.toggle('hide',!x.dataset.any.split(' ').some(c=>o[c])));
      Q('[data-sub]',box).forEach(x=>x.classList.toggle('hide',radio(x.dataset.sub)!=='Oui'));
    }
    const site=$('compSite');
    if(site){
      site.classList.toggle('hide',!(o.diat||o.ia||o.ichtyo));
      Q('[data-c]',site).forEach(f=>f.classList.toggle('hide',!f.dataset.c.split(' ').some(c=>o[c])));
    }
    syncAutre();
  }
  function syncAutre(){
    Q('select[data-autre]').forEach(s=>{const f=document.querySelector(`[data-autre-de="${s.id}"]`);if(f)f.classList.toggle('hide',s.value!=='Autre')});
  }
  // « Autre » choisi sans précision, dans une partie affichée : bloque l'enregistrement (js/terrain.js)
  function autresManquants(){
    return Q('.compAutre').filter(f=>!f.closest('.hide')&&!f.classList.contains('hide')&&f.closest('#specific,#compSite')).map(f=>{
      const i=f.querySelector('input');return {id:i.id,label:(f.querySelector('label')?.textContent||'').replace(/\s*—\s*autre.*$/,'').replace(/(Diat|IA|Ichtyo)(\s*·\s*(IA|Ichtyo))*\s*$/,'').trim()};
    }).filter(x=>!String($(x.id)?.value||'').trim());
  }

  // ---------- Construction et restauration ----------
  function proposerCodeEtude(){
    const e=$('codeEtude');if(!e||!ctx)return;
    const auto=(ctx.net==='RCO'?'DCERCO973 ':'DCEbio973 ')+year();
    if(!e.value||/^DCE(bio|RCO)973 \d{4}$/.test(e.value))e.value=auto;
  }
  function after(){
    if(!$('compBio'))return;
    proposerCodeEtude();
    if($('fishMethod')&&!$('fishMethod').value)$('fishMethod').value='Filets maillants (IPG-G)';
    drawDiatSub();drawSurb();drawFish();drawMailles();calcIa();calcDuree();drawChips();sync();
  }
  // Fiche rouverte : les champs à id sont déjà remplis par app-core ; on redessine les tableaux à lignes
  // variables d'après leur JSON, puis on y reporte les valeurs. Anciennes fiches : individus « f_<espèce>_<n>_t/_p ».
  function restore(spec){
    spec=spec||{};
    if(!spec.fishJson&&$('fishJson')){
      const rows={};Object.entries(spec).forEach(([k,v])=>{const m=k.match(/^f_(.+)_(\d+)_([tp])$/);if(!m||v===''||v==null)return;const n=m[1].replace(/_/g,' ');(rows[n]=rows[n]||{t:[],p:[]})[m[3]][+m[2]-1]=String(v)});
      if(Object.keys(rows).length){const names=[...ESPECES.filter(s=>rows[s]),...Object.keys(rows).filter(s=>!ESPECES.includes(s))];setJson('fishJson',[...names.map(sp=>({sp,t:rows[sp].t,p:rows[sp].p})),...ESPECES.filter(s=>!rows[s]).map(sp=>({sp,t:[],p:[]}))])}
    }
    // Ancienne fiche BIO à module Biote (sans question Ichtyofaune) : rien n'est coché d'office, la fiche
    // reste telle qu'enregistrée ; le CRT reprend ses données de pêche dans la section Ichtyofaune.
    after();
    Object.entries(spec).forEach(([k,v])=>{const e=$(k);if(e&&e.type!=='radio'&&e.type!=='hidden'&&e.value===''&&v)e.value=v});
    calcIa();calcDuree();
  }
  function refresh(){drawChips();sync()}

  // ---------- Événements (délégués : le contenu est reconstruit à chaque changement de station) ----------
  document.addEventListener('input',e=>{
    const t=e.target;if(!t.closest||!t.closest('#compBio,#compSite'))return;
    if(t.dataset.json){
      const rows=jsonVal(t.dataset.json,[]),i=+t.dataset.i,k=t.dataset.k;
      if(t.dataset.json==='fishJson'){const r=rows[i]||(rows[i]={sp:'',t:[],p:[]});if(k==='sp')r.sp=t.value;else{(r[k]=r[k]||[])[+t.dataset.j]=t.value}}
      else{(rows[i]=rows[i]||['',''])[+k]=t.value}
      setJson(t.dataset.json,rows);return;
    }
    if(t.dataset.prof){const p=jsonVal('ichProfJson',{})||{};(p[t.dataset.prof]=p[t.dataset.prof]||['','',''])[+t.dataset.j]=t.value;setJson('ichProfJson',p);return}
    if(/^ia(Lpb|Lm)\d+$|^iaCoef$|^iaS_.+_pc$/.test(t.id))calcIa();
    if(/^ich(Pose|Rel)[DH]$/.test(t.id))calcDuree();
    if(t.id==='ichNbBat')drawMailles();
    if(t.id==='fishNbInd')drawFish();
  });
  document.addEventListener('change',e=>{
    const t=e.target;if(!t.closest)return;
    if(t.id==='date'){proposerCodeEtude();if($('compBio'))sync();return}
    if(!t.closest('#compBio,#compSite'))return;
    if(/^ich(Pose|Rel)[DH]$/.test(t.id))calcDuree();
    sync();
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('button');if(!b||!b.closest('#compBio,#compSite'))return;
    if(b.classList.contains('chip')&&b.closest('.compChips')){clickChip(b);return}
    if(b.dataset.add){
      const id=b.dataset.add,rows=jsonVal(id,[]);
      if(id==='fishJson'){rows.push({sp:'',t:[],p:[]});setJson(id,rows);drawFish();Q('#fishTable .compSp').pop()?.focus()}
      else{rows.push(['','']);setJson(id,rows);id==='diaSubJson'?drawDiatSub():drawSurb()}
      return;
    }
    if(b.dataset.del){const id=b.dataset.del,rows=jsonVal(id,[]);rows.splice(+b.dataset.i,1);setJson(id,rows);id==='fishJson'?drawFish():id==='diaSubJson'?drawDiatSub():drawSurb();return}
    if(b.dataset.maille!==undefined){const m=mailles();m.splice(+b.dataset.maille,1);$('ichMailles').value=m.join(',');drawMailles();return}
    if(b.dataset.mailleAdd){const i=b.parentNode.querySelector('.compMailleNew'),v=num(i.value);if(!Number.isFinite(v)||v<=0){i.focus();return}
      const m=mailles();if(!m.includes(String(v)))m.push(String(v));m.sort((a,b)=>num(a)-num(b));$('ichMailles').value=m.join(',');drawMailles();return}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList?.contains('compMailleNew')){e.preventDefault();e.target.parentNode.querySelector('[data-maille-add]')?.click()}});

  // ---------- Libellés (CRT, export Excel) ----------
  function labels(){
    const o={codeEtude:'Code étude',bioDia:'Diatomées réalisées',bioIa:'Invertébrés aquatiques réalisés',bioIchtyo:'Ichtyofaune réalisée',diaCode:'Code échantillon Diatomées',iaCode:'Code échantillon IA',
      siteXAmont:'X amont',siteYAmont:'Y amont',siteXAval:'X aval',siteYAval:'Y aval',
      diaSaison:'Saison',diaMateriel:'Matériel (Diat)',diaDouble:'Double prélèvement (Diat)',diaFixateur:'Fixateur (Diat)',diaProf:'Profondeur de l’eau (cm)',diaSA:'Substrats artificiels posés (Diat)',
      diaSupport:'Type de support',diaNbSupports:'Nombre de supports posés',diaX:'X du dispositif',diaY:'Y du dispositif',diaMotif:'Motif de la seconde pose',diaCom:'Commentaires Diatomées',diaSubJson:'Substrats prélevés (Diat)',
      iaTypeCE:'Type de cours d’eau',iaLpbMoy:'Lpb moyenne (m)',iaLmMoy:'Lm moyenne (m)',iaCoef:'Coefficient longueur / Lpb',iaLong:'Longueur du site (m)',iaSurf:'Surface au miroir (m²)',iaSurfP:'Surfaces 10 % · 5 % · 1 % (m²)',iaTotPc:'Total des % estimés',
      iaSml:'PEZSML — S.O.S. posés',smlSed:'Sédiments dans les S.O.S.',smlNbSos:'Nombre de S.O.S. retrouvés',smlCom:'Commentaires PEZSML',smlSurbJson:'Surbers (PEZSML)',
      ichPoseD:'Date de pose des filets',ichPoseH:'Heure de pose des filets',ichRelD:'Date de relève des filets',ichRelH:'Heure de relève des filets',ichNbBat:'Nombre de batteries',ichDuree:'Durée de pose',ichMailles:'Mailles (mm)',ichProfJson:'Profondeurs des filets',
      fishNbInd:'Nombre d’individus par espèce',fishJson:'Individus mesurés (poissons)',
      cmpMarnage:'Marnage, amplitude',cmpTrace:'Tracé du lit',cmpDepot:'Dépôt sur le fond',cmpGranulo:'Granulométrie dominante',cmpVitesse:'Vitesse du courant (cm/s)',cmpFacies:'Faciès d’écoulement (Malavoi)'};
    ['diaSaison','diaMateriel','diaFixateur','diaSupport','diaMotif','iaTypeCE','smlSed','cmpMarnage','cmpTrace'].forEach(k=>{o[k+'Autre']=(o[k]||k)+' — autre'});
    DIA_ROWS.forEach(([k,l])=>DIA_COLS.forEach(([c,cl])=>{o[`diaP_${k}_${c}`]=`Diat ${cl} — ${l}`}));
    SML_ROWS.forEach(([k,l])=>SML_COLS.forEach(([c,cl])=>{o[`smlP_${k}_${c}`]=`PEZSML ${cl} — ${l}`}));
    for(let i=1;i<=10;i++){o['iaLpb'+i]='Lpb '+i+' (m)';o['iaLm'+i]='Lm '+i+' (m)'}
    IA_SUB.forEach(([,l])=>l.forEach(([k,s])=>{o[`iaS_${k}_pc`]=s+' — %';VCL.forEach((v,i)=>{o[`iaS_${k}_v${i+1}`]=s+' — '+v+' cm/s'})}));
    PHY.forEach(([k,l])=>{o['ichPose_'+k]='Pose (soir) — '+l;o['ichRel_'+k]='Relève (matin) — '+l});
    POINTS.forEach((p,i)=>{o['ichC'+(i+1)]='Courant (s/m) — '+p;o['ichPr'+(i+1)]='Profondeur (m) — '+p});
    return o;
  }
  const LABELS=labels();
  // Clés reprises dans les sections « compartiments » du CRT (pas dans « Données complémentaires »)
  const isKey=k=>k in LABELS||/^f_.+_\d+_[tp]$/.test(k)||/^fish/.test(k)||k==='rcoDia'||k==='rcoInv'||k==='rcoDiaRef'||k==='rcoInvRef';

  // ---------- CRT : une section par compartiment ----------
  function crtPages(r,h){
    const sp=r.specific||{},cd=r.conditions||{},net=r.network,ins=r.insitu||{};
    const q=net==='RCO'?{diat:'rcoDia',ia:'rcoInv'}:{diat:'bioDia',ia:'bioIa',ichtyo:'bioIchtyo'};
    const code=net==='RCO'?{diat:'rcoDiaRef',ia:'rcoInvRef'}:{diat:'diaCode',ia:'iaCode'};
    const blank=v=>v==null||String(v).trim()==='';
    const v=k=>{const x=sp[k];if(blank(x))return '';return x==='Autre'&&!blank(sp[k+'Autre'])?'Autre : '+sp[k+'Autre']:x};
    const json=(k,d)=>{try{const x=JSON.parse(sp[k]||'');return x??d}catch(e){return d}};
    const fishOld=Object.keys(sp).some(k=>/^f_.+_\d+_[tp]$/.test(k)||(/^fish/.test(k)&&k!=='fishMethod'&&!blank(sp[k])));
    const o={diat:sp[q.diat]==='Oui',ia:sp[q.ia]==='Oui',ichtyo:net==='BIO'&&(sp.bioIchtyo==='Oui'||(!sp.bioIchtyo&&fishOld))};
    if(!o.diat&&!o.ia&&!o.ichtyo)return '';
    const kv=pairs=>h.kvTable(pairs.filter(p=>p&&!blank(p[1])));
    const autoVal=k=>({date:h.frDate(r.date),heure:r.heureDebut||'',op:(r.preleveurs||[]).join(', '),larg:cd.largeur||''})[k]??(INSITU[k]?(ins[INSITU[k]]?.value??''):'');
    function pass(prefix,cols,rows){
      const lignes=rows.map(([k,l,only])=>{const cells=cols.map(([c],j)=>only&&!only.includes(j)?null:(j===0&&AUTO[k]?autoVal(k):sp[`${prefix}_${k}_${c}`]));return {l,cells}}).filter(x=>x.cells.some(c=>!blank(c)));
      if(!lignes.length)return '';
      return '<table class="crtTable"><thead><tr><th></th>'+cols.map(c=>'<th>'+h.esc(c[1])+'</th>').join('')+'</tr></thead><tbody>'+lignes.map(x=>'<tr><th>'+h.esc(x.l)+'</th>'+x.cells.map(c=>c===null?'<td class="crtNa"></td>':'<td>'+h.cell(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    }
    const coords=()=>{const c=[['X amont',sp.siteXAmont],['Y amont',sp.siteYAmont],['X aval',sp.siteXAval],['Y aval',sp.siteYAval]];return c.some(x=>!blank(x[1]))?'<h3>Coordonnées du site (RGFG95 / UTM22N)</h3>'+kv(c):''};
    const page=(key,label,titre,body)=>h.page(label,'<div class="crtComp" data-comp="'+key+'"><h2>'+titre+'</h2>'+body+'</div>');
    const complements=keys=>{const lab={cmpMarnage:'Marnage, amplitude',cmpTrace:'Tracé du lit',cmpDepot:'Dépôt sur le fond',cmpGranulo:'Granulométrie dominante (rang)',cmpVitesse:'Vitesse du courant (cm/s, rang)',cmpFacies:'Faciès d’écoulement (rang)'};
      const p=keys.map(k=>[lab[k],cd[k]==='Autre'&&cd[k+'Autre']?'Autre : '+cd[k+'Autre']:cd[k]]).filter(x=>!blank(x[1]));return p.length?'<h3>Conditions du site — compléments</h3>'+kv(p):''};
    let out='';
    if(o.diat){
      const subs=json('diaSubJson',[]).filter(x=>!blank(x[0])||!blank(x[1]));
      out+=page('diat','DIATOMÉES','🔬 Diatomées',kv([['Code étude',sp.codeEtude],['Code échantillon',sp[code.diat]],['Saison',v('diaSaison')],['Matériel',v('diaMateriel')],['Double prélèvement',sp.diaDouble],['Fixateur',v('diaFixateur')],['Profondeur de l’eau (cm)',sp.diaProf],['Ombrage (SANDRE 1415)',cd.ombre],['Distance berge (m)',cd.berge]])+
        (subs.length?'<h3>Substrats prélevés</h3><table class="crtTable"><thead><tr><th>Substrat prélevé (SANDRE)</th><th>Nombre</th></tr></thead><tbody>'+subs.map(x=>'<tr><td>'+h.cell(x[0])+'</td><td>'+h.cell(x[1])+'</td></tr>').join('')+'</tbody></table>':'')+
        (sp.diaSA==='Oui'?'<h3>Substrats artificiels</h3>'+kv([['Type de support',v('diaSupport')],['Nombre de supports posés',sp.diaNbSupports],['X du dispositif',sp.diaX],['Y du dispositif',sp.diaY],['Motif de la seconde pose',v('diaMotif')]])+pass('diaP',DIA_COLS,DIA_ROWS)+(blank(sp.diaCom)?'':'<div class="crtComment">'+h.esc(sp.diaCom)+'</div>'):'')+
        complements(['cmpMarnage','cmpTrace','cmpDepot','cmpGranulo','cmpVitesse','cmpFacies']));
    }
    if(o.ia){
      const larg=[['Lpb (m)','iaLpb'],['Lm (m)','iaLm']],cols=Array.from({length:10},(_,i)=>i+1).filter(i=>larg.some(([,k])=>!blank(sp[k+i])));
      const subRows=IA_SUB.flatMap(([fam,l])=>l.map(([k,s])=>[fam,s,sp[`iaS_${k}_pc`],VCL.map((_,i)=>sp[`iaS_${k}_v${i+1}`])])).filter(x=>!blank(x[2])||x[3].some(c=>!blank(c)));
      const surb=json('smlSurbJson',[]).filter(x=>!blank(x[0])||!blank(x[1]));
      out+=page('ia','INVERTÉBRÉS AQUATIQUES','🐛 Invertébrés aquatiques — PEZADA',kv([['Code étude',sp.codeEtude],['Code échantillon',sp[code.ia]],['Type de cours d’eau',v('iaTypeCE')]])+coords()+
        (cols.length?'<h3>Description du prélèvement</h3><table class="crtTable"><thead><tr><th></th>'+cols.map(i=>'<th>'+i+'</th>').join('')+'</tr></thead><tbody>'+larg.map(([l,k])=>'<tr><th>'+l+'</th>'+cols.map(i=>'<td>'+h.cell(sp[k+i])+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')+
        kv([['Lpb moyenne (m)',sp.iaLpbMoy],['Lm moyenne (m)',sp.iaLmMoy],['Longueur du site (m)',sp.iaLong],['Surface au miroir (m²)',sp.iaSurf],['Surfaces 10 % · 5 % · 1 % (m²)',sp.iaSurfP],['Total des % estimés',sp.iaTotPc]])+
        (subRows.length?'<h3>Substrats — % estimé et prélèvements par classe de vitesse (cm/s)</h3><table class="crtTable"><thead><tr><th>Substrat</th><th>%</th>'+VCL.map(x=>'<th>'+h.esc(x)+'</th>').join('')+'</tr></thead><tbody>'+subRows.map(x=>'<tr><td>'+h.esc(x[1])+'</td><td>'+h.cell(x[2])+'</td>'+x[3].map(c=>'<td>'+h.cell(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')+
        (sp.iaSml==='Oui'?'<h3>PEZSML — substrats artificiels S.O.S.</h3>'+pass('smlP',SML_COLS,SML_ROWS)+(surb.length?'<table class="crtTable"><thead><tr><th>Surber</th><th>Type de substrat</th><th>Classe de vitesse (cm/s)</th></tr></thead><tbody>'+surb.map((x,i)=>'<tr><td>'+(i+1)+'</td><td>'+h.cell(x[0])+'</td><td>'+h.cell(x[1])+'</td></tr>').join('')+'</tbody></table>':'')+kv([['Sédiments dans les S.O.S.',v('smlSed')],['Nombre de S.O.S. retrouvés',sp.smlNbSos]])+(blank(sp.smlCom)?'':'<div class="crtComment">'+h.esc(sp.smlCom)+'</div>'):'')+
        complements(['cmpDepot','cmpFacies']));
    }
    if(o.ichtyo){
      const phy=p=>{const c=PHY.filter(([k])=>!blank(sp[p+'_'+k]));return c.length?'<table class="crtTable"><tr>'+c.map(([,l])=>'<th>'+h.esc(l)+'</th>').join('')+'</tr><tr>'+c.map(([k])=>'<td>'+h.cell(sp[p+'_'+k])+'</td>').join('')+'</tr></table>':''};
      const ms=String(sp.ichMailles||'').split(/[;,]/).map(s=>s.trim()).filter(Boolean),prof=json('ichProfJson',{})||{},nb=Math.max(1,parseInt(sp.ichNbBat)||1);
      const profRows=ms.filter(m=>Object.keys(prof).some(k=>k.startsWith(m+'|')&&(prof[k]||[]).some(c=>!blank(c))));
      const pts=[['Courant (s/m)','ichC'],['Profondeur (m)','ichPr']].filter(([,k])=>POINTS.some((_,i)=>!blank(sp[k+(i+1)])));
      let fish=json('fishJson',null);
      if(!Array.isArray(fish)){const rows={};Object.entries(sp).forEach(([k,x])=>{const m=k.match(/^f_(.+)_(\d+)_([tp])$/);if(!m||blank(x))return;const n=m[1].replace(/_/g,' ');(rows[n]=rows[n]||{t:[],p:[]})[m[3]][+m[2]-1]=x});fish=Object.entries(rows).map(([s,x])=>({sp:s,t:x.t,p:x.p}))}
      const ind=fish.flatMap(f=>Array.from({length:Math.max((f.t||[]).length,(f.p||[]).length)},(_,i)=>[f.sp,i+1,(f.t||[])[i],(f.p||[])[i]]).filter(x=>!blank(x[2])||!blank(x[3])));
      out+=page('ichtyo','ICHTYOFAUNE','🐟 Ichtyofaune — IPG-G',kv([['Code étude',sp.codeEtude],['Opérateurs (préleveurs)',(r.preleveurs||[]).join(', ')]])+coords()+
        '<div class="crtDuo"><div><h3>Pose des filets (soir)</h3>'+kv([['Date',h.frDate(sp.ichPoseD)],['Heure',sp.ichPoseH]])+phy('ichPose')+'</div><div><h3>Relève des filets (matin)</h3>'+kv([['Date',h.frDate(sp.ichRelD)],['Heure',sp.ichRelH]])+phy('ichRel')+'</div></div>'+
        '<h3>Filets maillants</h3>'+kv([['Nombre de batteries',sp.ichNbBat],['Durée de pose',sp.ichDuree],['Mailles (mm)',ms.join(' · ')]])+
        (profRows.length?'<table class="crtTable"><thead><tr><th>Maille</th>'+Array.from({length:nb},(_,b)=>'<th>Batterie '+(b+1)+' (déb. / mil. / fin, m)</th>').join('')+'</tr></thead><tbody>'+profRows.map(m=>'<tr><td>'+h.esc(m)+' mm</td>'+Array.from({length:nb},(_,b)=>'<td>'+((prof[m+'|'+(b+1)]||[]).some(c=>!blank(c))?prof[m+'|'+(b+1)].map(c=>blank(c)?'—':h.esc(c)).join(' / '):'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')+
        (pts.length?'<h3>Courant et profondeur en 5 points</h3><table class="crtTable"><thead><tr><th></th>'+POINTS.map(p=>'<th>'+p+'</th>').join('')+'</tr></thead><tbody>'+pts.map(([l,k])=>'<tr><th>'+l+'</th>'+POINTS.map((_,i)=>'<td>'+h.cell(sp[k+(i+1)])+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')+
        '<h3>Biote (poissons) — lot</h3>'+kv([['Identification du lot (référence unique)',sp.fishLot],['Méthode de capture employée',sp.fishMethod],['Date / heure mise en enceinte réfrigérée',h.dt(sp.fishCold)],['Température de stockage (°C)',sp.fishTemp],['Durée de stockage dans l’enceinte',sp.fishStorage],['Date / heure mise en enceinte réfrigérée pour envoi au laboratoire',h.dt(sp.fishColdSend)],['Date / heure d’envoi au laboratoire',h.dt(sp.fishSend)],['Date / heure d’arrivée au laboratoire',h.dt(sp.fishLab)],['Poids frais total du lot (g)',sp.fishWeight],['Autres informations utiles',sp.fishOtherInfo],
          ['Date / heure de l’opération',h.dt(sp.fishDateOp)],['Durée de l’opération',sp.fishDuration],['Conditions météorologiques',sp.fishWeather],['Conditions hydrologiques',sp.fishHydro]])+
        (ind.length?'<h3>Individus mesurés (taille / poids)</h3><table class="crtTable"><thead><tr><th>Espèce</th><th>Individu</th><th>Taille (mm)</th><th>Poids (g)</th></tr></thead><tbody>'+ind.map(x=>'<tr><td>'+h.cell(x[0])+'</td><td>'+x[1]+'</td><td>'+h.cell(x[2])+'</td><td>'+h.cell(x[3])+'</td></tr>').join('')+'</tbody></table>':'')+
        (blank(sp.fishObs)?'':'<h3>Remarques concernant les conditions de pêche</h3><div class="crtComment">'+h.esc(sp.fishObs)+'</div>')+
        complements(['cmpFacies']));
    }
    return out;
  }
  function realises(r){
    const sp=r?.specific||{};const v=[];
    if(sp.bioDia==='Oui'||sp.rcoDia==='Oui')v.push('Diatomées');
    if(sp.bioIa==='Oui'||sp.rcoInv==='Oui')v.push('Invertébrés aquatiques');
    if(sp.bioIchtyo==='Oui')v.push('Ichtyofaune');
    return v;
  }

  // Rubrique 7 : le bloc est construit une fois (contenu identique pour tous les réseaux)
  function initSite(){const s=$('compSite');if(s&&!s.dataset.ok){s.innerHTML=siteHtml();s.dataset.ok='1';drawChips()}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initSite);else initSite();

  window.compBio={html,after,restore,refresh,sync,autresManquants,labels:()=>LABELS,isKey,crtPages,realises,
    siteIds:['cmpMarnage','cmpMarnageAutre','cmpTrace','cmpTraceAutre','cmpDepot','cmpGranulo','cmpVitesse','cmpFacies'],
    actif:()=>!!$('compBio'),prevu:()=>ctx?prevu():null};
})();
