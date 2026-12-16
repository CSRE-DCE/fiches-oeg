/* Pictogrammes de la fiche (écran seulement) : conditions du site, paramètres in situ, vues photo et symboles
 * de la légende du schéma. Même grille 24 × 24 et même trait que js/icones.js ; la couleur suit le texte.
 *   - picto('meteo','1')     → pictogramme d'un choix (liste, valeur), ou '' s'il n'y en a pas
 *   - pictoParam('ph')       → pictogramme d'un paramètre in situ
 *   - pictoVue('Amont')      → pictogramme d'une vue photo
 *   - LEGENDE_SCHEMA         → symboles de la légende du schéma (dessinés au lieu de la capture d'écran)
 * La fiche imprimée ne les reprend pas : ils sont posés dans des éléments .guide (voir js/fiche-print.js).
 */
(function(){
  const T='fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
  const EAU='fill="currentColor" fill-opacity=".18" stroke="none"';      // aplat d'eau, discret
  const PLEIN='fill="currentColor" stroke="none"';
  const vague=(y,k)=>`<path class="aVague${k?' v1':''}" d="M3 ${y}c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0"/>`;
  const barre='<path class="aBarre" pathLength="1" d="M4.5 4.5l15 15" stroke-width="2"/>';             // « non » : pictogramme barré
  const inconnu='<circle cx="12" cy="12" r="8.5"/><path class="aQ" d="M9.7 9.6a2.4 2.4 0 1 1 3.3 2.2c-.6.3-1 .8-1 1.5v.5M12 16.5v.1"/>';
  const soleil=(cx,cy,r)=>`<circle class="aAstre" cx="${cx}" cy="${cy}" r="${r}"/><g class="aRayons">`+[0,45,90,135,180,225,270,315].map(a=>{const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180),r1=r+2,r2=r+3.6;return `<path d="M${(cx+c*r1).toFixed(1)} ${(cy+s*r1).toFixed(1)}L${(cx+c*r2).toFixed(1)} ${(cy+s*r2).toFixed(1)}"/>`}).join('')+'</g>';
  const nuage='<path class="aNuage" d="M7 17.5h10a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6-.8A3.9 3.9 0 0 0 7 17.5z"/>';
  const nuageHaut='<path class="aNuageHaut" d="M7 14h10a3.3 3.3 0 0 0 .3-6.6 4.8 4.8 0 0 0-9.2-.7A3.7 3.7 0 0 0 7 14z"/>';
  const verre=(contenu='')=>'<path d="M6 4h12l-1.4 15.2a1.5 1.5 0 0 1-1.5 1.3H8.9a1.5 1.5 0 0 1-1.5-1.3z"/>'+contenu;
  const eauVerre='<path class="aLiquide" d="M7.1 9h9.8l-.9 10H8z" ';
  const goutteVerre='<path class="aGoutteVerre" opacity="0" d="M12 .6c-1 1.3-1.5 2.1-1.5 2.7a1.5 1.5 0 0 0 3 0c0-.6-.5-1.4-1.5-2.7z" fill="currentColor" stroke="none"/>'; // goutte qui tombe dans le verre (animation seulement)
  const lit=(niveau)=>{ // coupe en travers d'un cours d'eau, niveau d'eau de 0 (vide) à 1 (plein)
    const y=19-niveau*12;
    return niveau>0?`<path class="aEau" d="M${(6-(19-y)/12*3).toFixed(1)} ${y.toFixed(1)}L6 19h12l${((19-y)/12*3).toFixed(1)} -${(19-y).toFixed(1)}z" ${EAU}/><path class="aSurface" d="M${(6-(19-y)/12*3).toFixed(1)} ${y.toFixed(1)}H${(18+(19-y)/12*3).toFixed(1)}"/>`:'';
  };
  const berges='<path d="M2 7h1l3 12h12l3-12h1"/>';
  // Cours d'eau vu du dessus, courant vers la droite (petite flèche au-dessus de la berge)
  const riviere='<path d="M2 7.5h20M2 16.5h20"/><path class="aCourant" d="M15 3.5h6M19.2 1.8 21 3.5l-1.8 1.7" stroke-width="1.4"/>';
  const seuilEn=x=>`<path class="aSeuil" d="M${x} 7.5v9" stroke-width="2.6"/>`;
  const point=x=>`<circle class="aPoint" cx="${x}" cy="12" r="2" ${PLEIN}/>`;
  const zone='<rect class="aZone" x="5" y="9" width="14" height="6" rx="3" stroke-dasharray="2 2"/>';
  const arbre=(x,y,s)=>`<g class="aArbre"><circle cx="${x}" cy="${y}" r="${3*s}"/><path d="M${x} ${y+3*s}v${3*s}"/></g>`;
  const odeurs=n=>[8,12,16].slice(0,n).map((x,i)=>`<path class="aFumet f${i}" d="M${x} 15c-1.2-1.3-1.2-2.7 0-4s1.2-2.7 0-4"/>`).join('');
  const surface='<path d="M3 18.5h18"/>';
  const verreTrouble=n=>verre([[10,12],[13.5,14],[11,16.5],[14,10.5],[9.5,9.5],[12.5,17.5],[15,15.5],[10.5,14.5]].slice(0,n).map(([x,y],i)=>`<circle class="aGrain g${i}" cx="${x}" cy="${y}" r=".8" ${PLEIN}/>`).join(''));
  const gouttes=(xs,y,l)=>xs.map((x,i)=>`<path class="aPluie p${i}" d="M${x} ${y}l-1 ${l}"/>`).join('');
  const thermo='<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a3.5 3.5 0 1 1-4 0z"/><path class="aMercure" d="M12 15.5V9"/>';

  // Phénomènes observés sur l'eau : pictogramme seul pour « Oui », barré pour « Non »
  const PHENO={
    irisations:'<path class="aIris" d="M6.5 14a5.5 5.5 0 0 1 11 0"/><path class="aIris i1" d="M9 14a3 3 0 0 1 6 0"/>'+vague(18),
    mousse:'<circle class="aBulle" cx="8" cy="13" r="2.2"/><circle class="aBulle b1" cx="12.5" cy="11.5" r="2.8"/><circle class="aBulle b2" cx="16.5" cy="13.5" r="1.8"/><circle class="aBulle b3" cx="10.5" cy="8" r="1.3"/>'+vague(18),
    feuilles:'<path class="aFeuille" d="M6 15c0-5 4-8 11-8 0 6-3.5 8.5-8 8.5M6 15c2.5-2.5 5-4 7-5"/>'+vague(19),
    boues:'<g class="aBoue"><path d="M5 15.5c0-2 2-3 3.5-2.5.5-1.8 3-2.3 4.2-.8 1.4-1 3.8-.2 3.8 1.8 1.5.2 2.5 1.2 2 2.5z" '+EAU+'/><path d="M5 15.5c0-2 2-3 3.5-2.5.5-1.8 3-2.3 4.2-.8 1.4-1 3.8-.2 3.8 1.8 1.5.2 2.5 1.2 2 2.5"/></g>'+vague(19),
    autresCorps:'<g class="aFlotte"><path d="M10 6h3M10.5 6v2.5L9 10.5v5h5v-5l-1.5-2V6"/><path d="M9 13h5"/></g>'+vague(18.5)
  };
  const ouiNon=k=>({'0':inconnu,'1':PHENO[k],'2':PHENO[k]+barre});

  const CHOIX={
    meteo:{
      '1':soleil(12,12,4),
      '2':soleil(8.5,8.5,2.8)+'<path class="aNuage" d="M9.5 19h8.5a2.8 2.8 0 0 0 .3-5.6 4 4 0 0 0-7.7-.6A3.1 3.1 0 0 0 9.5 19z"/>',
      '8':nuageHaut+'<path class="aNuageBas" d="M5 19.5h9.5a2.7 2.7 0 0 0 .2-5.4"/>',
      '3':nuageHaut+'<path class="aBrume" d="M6 17.5h12"/><path class="aBrume b1" d="M8 20.5h8"/>',
      '4':nuageHaut+gouttes([9,13,17],16.5,2),
      '5':nuageHaut+'<path class="aEclair" d="M12.5 14.5 10 18.5h3.5L11 22.5"/>'+gouttes([7.5,17],16.5,2.5),
      '6':'<path class="aFlocon" d="M12 3.5v17M4.6 7.75l14.8 8.5M4.6 16.25l14.8-8.5M10 5l2 1.5L14 5M10 19l2-1.5 2 1.5"/>',
      '7':thermo+'<path class="aFlocon" d="M18 4.5v5M15.8 5.8l4.4 2.4M15.8 8.2l4.4-2.4"/>',
      '9':'<path class="aCouchant" d="M7 16a5 5 0 0 1 10 0"/><path d="M3 16h18M6 19.5h12"/><path class="aLueur" d="M12 6.5v2M5.8 9.8l1.4 1.4M18.2 9.8l-1.4 1.4"/>',
      '10':soleil(12,9,3)+'<path d="M3 19.5h18"/><path class="aFissure" pathLength="1" d="M8 19.5l1.5-2M14 19.5l-1-2.2 1.5-1"/>'
    },
    seuil:{
      '0':inconnu,
      '1':riviere+point(7)+seuilEn(15),
      '2':riviere+seuilEn(9)+point(17),
      '3':riviere+point(12),
      '4':riviere+seuilEn(6)+point(12)+seuilEn(18),
      '5':riviere+seuilEn(12)+point(12),
      '6':riviere+zone+seuilEn(12),
      '7':riviere+zone+seuilEn(9.5)+seuilEn(14.5)
    },
    typePrelSandre:{
      '0':inconnu,
      '1':'<path d="M2 11h5l3 4"/><circle cx="5" cy="5.5" r="1.5"/><path d="M5 7v4"/><path class="aPerche" d="M5 8.5l4 2.5 4 5"/>'+'<path class="aVague" d="M10 17.5c1.5-1 3-1 4.5 0s3 1 4.5 0 2-.8 3-.5"/>',
      '2':'<g class="aMarcheur"><circle cx="12" cy="4.5" r="1.6"/><path d="M12 6.5v6M9 9.5h6M12 12.5l-2 5M12 12.5l2 5"/></g>'+vague(17)+vague(20.5,1),
      '3':'<path d="M2 9.5h20M4 9.5v3.5M20 9.5v3.5M4 13c3-3 13-3 16 0"/><path class="aCorde" d="M12 9.5v6.5"/><circle class="aSeauPont" cx="12" cy="17.2" r="1.2"/>'+vague(20.5),
      '4':'<g class="aBateau"><path d="M3 15h18l-2.5 3.5h-13z"/><path d="M12 15V6l5 6h-5"/></g>'+vague(21)
    },
    hydro:{
      '0':inconnu,
      '1':berges+'<path class="aFissure" pathLength="1" d="M8.5 19l1-2-1-1.5M14 19l1.2-1.8-.7-1.4"/>',
      '2':berges+'<ellipse class="aFlaque" cx="9" cy="17.6" rx="2" ry=".8" '+EAU+'/><ellipse class="aFlaque f1" cx="15" cy="17.6" rx="2.4" ry=".8" '+EAU+'/><path class="aRide" d="M7 17.6h4"/><path class="aRide f1" d="M13 17.6h4.4"/>',
      '3':berges+lit(.25),
      '4':berges+lit(.5),
      '5':berges+lit(.92),
      '6':'<path class="aEau" d="M1.5 6.5h20.5" '+EAU+'/><path d="M2 9.5h1l2.5 9.5h13L21 9.5h1"/><path class="aEau" d="M5.2 18.5 2.8 9.5H1.5V5.5h21v4h-1.3l-2.4 9z" '+EAU+'/><path class="aDeborde" d="M1.5 5.5c1.6-1 3.2-1 4.8 0s3.2 1 4.8 0 3.2-1 4.8 0 3.2 1 4.8 0"/>'
    },
    aspect:{
      '1':'<path class="aEtoile" d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5z"/><path class="aEtincelle" d="M18 16v4M16 18h4"/>',
      '2':'<path class="aCouvercle" d="M5.5 7.5h13M10 7.5V5h4v2.5"/><path d="M7 7.5l1 12h8l1-12"/><path class="aTache" d="M10 11l1 2.5-1.5 1.5M14.5 11.5l-1 3"/><circle class="aMouche" opacity="0" cx="19.5" cy="4" r=".7" fill="currentColor" stroke="none"/>'
    },
    irisations:ouiNon('irisations'),mousse:ouiNon('mousse'),feuilles:ouiNon('feuilles'),boues:ouiNon('boues'),
    autresCorps:{'1':PHENO.autresCorps,'2':PHENO.autresCorps+barre},
    coloration:{
      '0':inconnu,
      '1':verre(goutteVerre),
      '2':verre(eauVerre+'fill="currentColor" fill-opacity=".25" stroke="none"/>'+goutteVerre),
      '3':verre(eauVerre+'fill="currentColor" fill-opacity=".7" stroke="none"/>'+goutteVerre)
    },
    limpidite:{'0':inconnu,'1':verre('<path class="aReflet" d="M9.5 11.5l5 5M14.5 11.5l-5 5" stroke-opacity=".35"/>'),'2':verreTrouble(3),'3':verreTrouble(8)},
    odeur:{'0':inconnu,'1':odeurs(2).replace(/<path/g,'<path stroke-dasharray="1.5 2"')+surface+barre,'2':odeurs(1).replace('M8','M12')+surface,'3':odeurs(3)+surface},
    ombre:{
      '1':soleil(12,9.5,3.2)+'<path d="M3 20h18"/>',
      '2':soleil(17,6.5,2.2)+arbre(8,10,1.2)+'<path d="M3 20h18M5 20l3-2.5 3 2.5"/>',
      '3':arbre(7,8,1.3)+arbre(16,7.5,1.6)+'<path d="M3 20h18"/><path class="aOmbre" d="M3 17h17" stroke-dasharray="1.5 1.8"/>'
    },
    debitTendance:{
      '0':inconnu,
      '1':'<path class="aFleche fStable" d="M3 12h17M16 8l4 4-4 4"/>',
      '2':'<path class="aFleche fHausse" d="M4 18 19 6M13 6h6v6"/>',
      '3':'<path class="aFleche fBaisse" d="M4 6l15 12M19 12v6h-6"/>',
      '4':'<path class="aZigzag" pathLength="1" d="M3 14l4-5 4 6 4-7 3 4h3"/><path class="aPointe" d="M18 9.5l3 2.5-3 2.5"/>'
    }
  };
  // EL : marée (niveau qui monte, descend ou reste) et incidence d'une activité humaine
  const plage='<path d="M3 20.5h18"/><path class="aVague" d="M3 17.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0"/>';
  CHOIX.elMaree={
    'Montante':plage+'<path class="aMonte" d="M12 14V4M8 8l4-4 4 4"/>',
    'Descendante':plage+'<path class="aDescend" d="M12 4v10M8 10l4 4 4-4"/>',
    'Étal':plage+'<path d="M5 9h14M5 12.5h14" stroke-opacity=".55"/><path class="aEtal" d="M16 6.5 19 9l-3 2.5"/><path class="aEtal e1" d="M8 10 5 12.5 8 15"/>'
  };
  const usine='<path d="M3 20V11l5 3v-3l5 3V6h3v14z"/><path d="M16 9h3v11"/><path d="M2 20h20"/><path d="M7 17h2M12 17h2"/><circle class="aFumee" opacity="0" cx="14.5" cy="4.3" r="1"/><circle class="aFumee s1" opacity="0" cx="14.5" cy="4.3" r="1"/>';
  CHOIX.elIncidence={'Oui':usine,'Non':usine+barre};
  CHOIX.elIntensite=CHOIX.coloration;
  // Teinte de l'eau : pastille de couleur plutôt que pictogramme
  const TEINTES={'1':'#ffffff','2':'#1f7ae0','3':'#1f9a9a','4':'#3c9a3c','5':'#9ab52e','6':'#e3c22c','7':'#b58a2a','8':'#a9784a','9':'#5e3b22','10':'#8a8f94','11':'#1b1b1b','12':'#f4f4f0'};

  const PARAM={
    ph:'<path d="M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/><text x="12" y="17.3" text-anchor="middle" font-size="6.4" font-weight="700" font-family="inherit" fill="currentColor" stroke="none">pH</text>',
    temp:thermo+'<path d="M15.5 8h3M15.5 11h2"/>'+'<path d="M2.5 20.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" stroke-opacity=".6"/>',
    air:thermo+'<path d="M16 7.5h3.5a1.5 1.5 0 1 0-1.5-1.5M16 11h5.5a1.5 1.5 0 1 1-1.5 1.5"/>',
    cond:'<path d="M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/><path d="M12.8 9.5 10 14.5h3.5l-2.4 4.5"/>',
    sal:'<path d="M5.5 11.5 9 9.5l3.5 2v4l-3.5 2-3.5-2z"/><path d="M5.5 11.5 9 13.5l3.5-2M9 13.5v4"/><path d="M13.5 7.5 16 6l2.5 1.5v3L16 12l-2.5-1.5zM13.5 7.5 16 9l2.5-1.5M16 9v3"/><path d="M15 16.5h4.5M15 19.5h3"/>',
    o2:'<circle cx="9.5" cy="13" r="5.5"/><text x="9.5" y="15.4" text-anchor="middle" font-size="6.6" font-weight="700" font-family="inherit" fill="currentColor" stroke="none">O₂</text><circle cx="17.5" cy="7" r="2.3"/><circle cx="19" cy="13.5" r="1.3"/>',
    o2pc:'<circle cx="9.5" cy="13" r="5.5"/><text x="9.5" y="15.4" text-anchor="middle" font-size="6.6" font-weight="700" font-family="inherit" fill="currentColor" stroke="none">O₂</text><path d="M16 11.5l4.5-6"/><circle cx="16.3" cy="6.3" r="1.1"/><circle cx="20.2" cy="10.8" r="1.1"/>',
    turb:verreTrouble(8),
    redox:'<path d="M4 9h13l-3-3M20 15H7l3 3"/><text x="12" y="13.6" text-anchor="middle" font-size="5" font-weight="700" font-family="inherit" fill="currentColor" stroke="none">e⁻</text>'
  };
  const PARAM_ALIAS={o2mg:'o2',condus:'cond',condms:'cond'};

  // Vues photo : cours d'eau vu du dessus, amont en haut, courant vers le bas. Rive gauche = à gauche de qui
  // regarde vers l'aval, donc à DROITE sur le dessin (convention hydrographique)
  const fleuve='<path d="M6 2.5v19M18 2.5v19" stroke-opacity=".5"/><path d="M15.5 17v4M14 19.5l1.5 1.5 1.5-1.5" stroke-opacity=".6" stroke-width="1.4"/>';
  const cone=(x,y,a)=>{ // appareil en (x,y) visant dans la direction a (degrés, 0 = haut)
    const r=a*Math.PI/180,l=8,o=.55;const p=(ang)=>[(x+Math.sin(r+ang)*l).toFixed(1),(y-Math.cos(r+ang)*l).toFixed(1)];
    const [x1,y1]=p(-o),[x2,y2]=p(o);
    return `<path d="M${x} ${y}L${x1} ${y1}A${l} ${l} 0 0 1 ${x2} ${y2}z" ${EAU}/><path d="M${x} ${y}L${x1} ${y1}M${x} ${y}L${x2} ${y2}"/><circle cx="${x}" cy="${y}" r="1.6" ${PLEIN}/>`;
  };
  const VUES={
    'Amont':fleuve+cone(11,14,0),
    'Aval':fleuve+cone(11,9,180),
    'Rive gauche':fleuve+cone(9.5,11,90),
    'Rive droite':fleuve+cone(14.5,11,-90),
    'Annexe':'<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17v.1"/>'
  };

  // Titres de la partie « Échantillonnage, pré-traitement et transport »
  const TITRES={
    gants:'<path d="M7.5 21v-4.5L4.3 12.2a1.4 1.4 0 0 1 2.2-1.7L8 12V5.5a1.3 1.3 0 0 1 2.6 0V11V4.3a1.3 1.3 0 0 1 2.6 0V11V5a1.3 1.3 0 0 1 2.6 0v6.3V7.3a1.3 1.3 0 0 1 2.6 0v8.2c0 2.4-1.3 4-3 5.5z"/><path d="M7.5 19h9"/>',
    echantillonnage:'<path d="M12 2v4"/><rect x="8" y="6" width="8" height="13" rx="2"/><path d="M8 9.5h8M8 15.5h8"/><path d="M10 19v2.5M14 19v2.5"/><path d="M9.5 12.5h5" stroke-opacity=".5"/>',
    froid:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2M4 10.5l3-.5-1-3M20 13.5l-3 .5 1 3M4 13.5l3 .5-1 3M20 10.5l-3-.5 1-3"/>',
    suiviTemp:thermo+'<path d="M16 6h5M16 9.5h3.5M16 13h5"/>',
    recepteur:'<path d="M3 20.5h18M5 20.5V9l7-4.5L19 9v11.5"/><path d="M9 20.5v-5h6v5"/><path d="M10 10.5a2 2 0 0 1 4 0c0 1.2-2 1.5-2 3" stroke-opacity=".6"/>',
    remise:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>'
  };
  const svg=(corps,cls='pic',ic)=>corps?`<svg class="${cls}"${ic?` data-ic="${ic}"`:''} viewBox="0 0 24 24" aria-hidden="true"><g ${T}>${corps}</g></svg>`:'';
  window.picto=function(liste,valeur){
    if(liste==='teinte'){const c=TEINTES[valeur];return c?`<span class="pastille" style="background:${c}" aria-hidden="true"></span>`:''}
    return svg(CHOIX[liste]&&CHOIX[liste][valeur],'pic',liste+'-'+valeur);
  };
  window.pictoParam=k=>svg(PARAM[PARAM_ALIAS[k]||k],'pic picParam');
  window.pictoTitre=k=>svg(TITRES[k],'pic picTitreSvg');
  window.pictoVue=v=>svg(VUES[v],'pic picVue');
  window.listesPicto=new Set(Object.keys(CHOIX).concat('teinte'));

  // ---------- Symboles du schéma : une seule définition (légende à l'écran + dessin sur la toile) ----------
  // Carré 24×24, quelques traits chacun : faciles à refaire à main levée sur une fiche papier.
  // d = trait, f = forme pleine (teinte claire) dessinée dessous, c = [trait, teinte]
  const S=(d,c,f)=>({d,c,f});
  window.SYMBOLES_DESSIN={
    prelEau:S('M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11zM9.8 12.3l4.4 4.4M14.2 12.3l-4.4 4.4',['#00AC9F','#d6f2ef'],'M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z'),
    prelSed:S('M2.5 19.5c1.5-6 5-9.5 9.5-9.5s8 3.5 9.5 9.5zM9.8 12.8l4.4 4.4M14.2 12.8l-4.4 4.4',['#8e3b1f','#f6e3d6'],'M2.5 19.5c1.5-6 5-9.5 9.5-9.5s8 3.5 9.5 9.5z'),
    sens:S('M3 12h17M14 6l6 6-6 6',['#1d6fb8']),
    foret:S('M2 11a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1 5 0M4.5 17a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1 5 0',['#1e6b34']),
    herbes:S('M2 19.5h20M5 19.5 3.5 13M7 19.5V11M9 19.5l1.5-6M15 19.5 13.5 13M17 19.5V11M19 19.5l1.5-6',['#4c9a2a']),
    branche:S('M3 18 21 7M9 14.5 7 8.5M14.5 11.2l5 3.3',['#7a4b24']),
    arbre:S('M12 21v-6M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z',['#2e7d32','#c8e6c0'],'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z'),
    tronc:S('M5.5 9h13M5.5 15h13M5.5 9a2 3 0 0 0 0 6M18.5 9a2 3 0 1 1 0 6 2 3 0 1 1 0-6',['#7a4b24','#e7cfb0'],'M5.5 9h13a2 3 0 0 1 0 6h-13a2 3 0 0 1 0-6z'),
    plantes:S('M12 12C9.5 10 9.5 5 12 3.5c2.5 1.5 2.5 6.5 0 8.5zM12 12c-2.5 2-2.5 7 0 8.5 2.5-1.5 2.5-6.5 0-8.5zM12 12c-2-2.5-7-2.5-8.5 0 1.5 2.5 6.5 2.5 8.5 0zM12 12c2-2.5 7-2.5 8.5 0-1.5 2.5-6.5 2.5-8.5 0z',['#178a6a','#c9eedf'],'M12 12C9.5 10 9.5 5 12 3.5c2.5 1.5 2.5 6.5 0 8.5zM12 12c-2.5 2-2.5 7 0 8.5 2.5-1.5 2.5-6.5 0-8.5zM12 12c-2-2.5-7-2.5-8.5 0 1.5 2.5 6.5 2.5 8.5 0zM12 12c2-2.5 7-2.5 8.5 0-1.5 2.5-6.5 2.5-8.5 0z'),
    roches:S('M2.5 19.5 4.5 13l4-2.5 4 3 .8 6zM13.3 19.5l2-4.5 3.2-1.2 3 2.2v3.5z',['#5f6b78','#dde2e8'],'M2.5 19.5 4.5 13l4-2.5 4 3 .8 6zM13.3 19.5l2-4.5 3.2-1.2 3 2.2v3.5z'),
    sables:S([[5,8],[10,6.5],[15,8],[19.5,6.5],[3.5,12.5],[8,11.5],[12.5,12.5],[17,11.5],[21,12.5],[5.5,17],[10,16],[14.5,17],[19,16]].map(([x,y])=>`M${x} ${y}h.01`).join(''),['#c79a16']),
    boues:S('M2.5 9.5c1.6-1.6 3.2-1.6 4.8 0s3.2 1.6 4.8 0 3.2-1.6 4.8 0 3.2 1.6 4.8 0M2.5 15c1.6-1.6 3.2-1.6 4.8 0s3.2 1.6 4.8 0 3.2-1.6 4.8 0 3.2 1.6 4.8 0M7 19.5h.01M12 19.5h.01M17 19.5h.01',['#6b4a2b']),
    bateau:S('M2 12.5h20l-3.5 5h-13zM15 12.5l4-8',['#1d4e89','#dbe8f6'],'M2 12.5h20l-3.5 5h-13z'),
    bateauM:S('M7 12.5h15l-3.5 5H9.5zM2.5 9h4v4.5h-4zM4.5 13.5v5',['#1d4e89','#dbe8f6'],'M7 12.5h15l-3.5 5H9.5z'),
    voiture:S('M2.5 16.5v-4.5l3.5-4.5h10l4 4.5h1.5v4.5zM5.5 17.5a2 2 0 1 0 4 0 2 2 0 0 0-4 0M14.5 17.5a2 2 0 1 0 4 0 2 2 0 0 0-4 0',['#37474f','#e3e8ec'],'M2.5 16.5v-4.5l3.5-4.5h10l4 4.5h1.5v4.5z'),
    maison:S('M3.5 11.5 12 4l8.5 7.5M6 9.5V20h12V9.5M10 20v-5h4v5',['#b5562b','#f8dfd1'],'M6 9.3 12 4l6 5.3V20H6z'),
    carbet:S('M2 11 12 4l10 7zM5.5 11v9M18.5 11v9M3 20h18',['#8a5a2b','#f1dfc6'],'M2 11 12 4l10 7z'),
    village:S('M2 19.5V14l4-4 4 4v5.5zM14 19.5V14l4-4 4 4v5.5z',['#b5562b','#f8dfd1'],'M2 19.5V14l4-4 4 4v5.5zM14 19.5V14l4-4 4 4v5.5z'),
    humain:S('M12 3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4M12 7.5v7.5M7 10.5h10M12 15l-3.5 6M12 15l3.5 6',['#37474f']),
    industrie:S('M2.5 20.5v-9l5 3v-3l5 3V6h4v14.5zM2 20.5h20M17.5 3.5c1.2-1 2.6-1 4 0',['#4b5563','#e5e7eb'],'M2.5 20.5v-9l5 3v-3l5 3V6h4v14.5z'),
    pontBois:S('M2 9h20M2 15h20M5 9v6M9 9v6M13 9v6M17 9v6M21 9v6',['#8a5a2b','#ecd7b8'],'M2 9h20v6H2z'),
    pontRoute:S('M5.5 9h13M5.5 15h13M5.5 9 2.5 6M5.5 15l-3 3M18.5 9l3-3M18.5 15l3 3',['#4b5563','#eceff1'],'M5.5 9h13v6h-13z'),
    route:S('M2 8h20M2 16h20M2.5 12h3M10.5 12h3M18.5 12h3',['#4b5563','#eceff1'],'M2 8h20v8H2z'),
    piste:S('M2 8.5h3.5M9 8.5h3.5M16 8.5h3.5M2 15.5h3.5M9 15.5h3.5M16 15.5h3.5',['#9a6a35','#f3e7d3'],'M2 8.5h20v7H2z'),
    dechets:S('M7 9.5c-3.5 2.5-4.5 6.5-3 9.5s9 3 10.5 0 .5-7-3-9.5zM7 9.5 8 6l1.5 1.5L11 6l.5 3.5M16 12.5h5v8h-5zM16 15h5',['#c0392b','#fdecea'],'M7 9.5c-3.5 2.5-4.5 6.5-3 9.5s9 3 10.5 0 .5-7-3-9.5zM16 12.5h5v8h-5z'),
    irisation:S('M4.5 13c-1.5-4 3-7.5 7-6.5 3-2 8 0 8 4 2 3-1 7-5 6.5-3 2-8 1.5-10-4zM8 11.5c1-1.5 3-2 4.5-1.5M11 15c2 .5 4 0 5-1.5',['#7b4fa0','#ece3f5'],'M4.5 13c-1.5-4 3-7.5 7-6.5 3-2 8 0 8 4 2 3-1 7-5 6.5-3 2-8 1.5-10-4z')
  };
  // Pictogramme SVG en couleurs (teinte pâle dessous, trait par-dessus)
  window.symboleSvg=(k,cls='pic picLegende')=>{const s=SYMBOLES_DESSIN[k];if(!s)return '';
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${s.f?`<path d="${s.f}" fill="${s.c[1]||'none'}" stroke="none"/>`:''}<path d="${s.d}" fill="none" stroke="${s.c[0]}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`};
  window.LEGENDE_SCHEMA=[
    ['prelEau','Point de prélèvement eau'],['prelSed','Point de prélèvement sédiment'],['foret','Forêt (ou grosses végétations)'],
    ['herbes','Herbes'],['branche','Branche'],['arbre','Arbre'],['tronc','Tronc d’arbre'],['plantes','Plantes aquatiques'],
    ['voiture','Voiture'],['roches','Roches / cailloux'],['bateau','Bateau non motorisé'],['carbet','Carbet'],
    ['sens','Écoulement naturel (sans influence de la marée)'],['bateauM','Bateau motorisé'],['boues','Boues'],['pontBois','Pont en bois'],
    ['maison','Maison'],['village','Village'],['humain','Activité humaine'],['sables','Sables'],['pontRoute','Pont routier'],['route','Route'],
    ['piste','Piste'],['industrie','Activité industrielle'],['dechets','Déchets'],['irisation','Irisation (film d’hydrocarbures)']
  ].map(([k,t])=>({cle:k,texte:t,svg:symboleSvg(k)}));
})();
