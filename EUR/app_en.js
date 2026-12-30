(async function(){
if(!window.d3||!window.topojson){document.getElementById('m01').textContent='Could not load the charting library. Please reload the page.';return}
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ok=v=>v!=null&&v!==''&&!isNaN(v);
const nf=(v,d=1)=>!ok(v)?'—':(+v).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d});
const nf0=v=>nf(v,0);
const sgn=(v,d=1)=>!ok(v)?'—':(v>0?'+':'')+nf(v,d);
const tip=$('tip');
const porque=d=>['BA','LI','XK'].includes(d.pais)&&!ok(d.V_pais)&&!ok(d.V_europa)?'<br>'+(ok(d.S_pais)?'No index: there are no income data for this country.':'No index: social data are missing for this country.'):'';
function showTip(e,h){tip.innerHTML=h;tip.hidden=false;tip.style.left=Math.max(4,Math.min(e.clientX+14,innerWidth-270))+'px';tip.style.top=Math.min(e.clientY+14,innerHeight-130)+'px'}
function hideTip(){tip.hidden=true}

/* ---- carga ---- */
const GET=window.PZ_GET||{json:u=>d3.json(u),csv:u=>d3.csv(u,d3.autoType)};
let N3T,PAT,N3,PR,TP,CORR,DIC;
try{[N3T,PAT,N3,PR,TP,CORR,DIC]=await Promise.all([GET.json('data/nuts3.json'),GET.json('data/paises.json'),GET.csv('data/nuts3_datos.csv'),GET.csv('data/paises_resumen.csv'),GET.csv('data/tipologias_perfil.csv'),GET.csv('data/correlaciones_componentes.csv'),GET.csv('data/diccionario.csv')])}
catch(e){$('m01').textContent='Could not load the portal data. Please reload the page.';return}
const rewind=f=>{const g=f.geometry;if(!g)return f;const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
  polys.forEach(p=>{if(d3.geoArea({type:'Polygon',coordinates:p})>2*Math.PI)p.forEach(r=>r.reverse())});return f};

const ENN={AL:'Albania',AT:'Austria',BA:'Bosnia and Herzegovina',BE:'Belgium',BG:'Bulgaria',CH:'Switzerland',CY:'Cyprus',CZ:'Czechia',DE:'Germany',DK:'Denmark',EE:'Estonia',EL:'Greece',ES:'Spain',FI:'Finland',FR:'France',HR:'Croatia',HU:'Hungary',IE:'Ireland',IS:'Iceland',IT:'Italy',LI:'Liechtenstein',LT:'Lithuania',LU:'Luxembourg',LV:'Latvia',ME:'Montenegro',MK:'North Macedonia',MT:'Malta',NL:'Netherlands',NO:'Norway',PL:'Poland',PT:'Portugal',RO:'Romania',RS:'Serbia',SE:'Sweden',SI:'Slovenia',SK:'Slovakia',UK:'United Kingdom',XK:'Kosovo'};
PR.forEach(p=>{p.nombre=ENN[p.pais]||p.nombre});
const trT=n=>n==null?n:String(n).replace(/E (alta|media|baja)/,(m,x)=>({alta:'High',media:'Medium',baja:'Low'})[x]+' E').replace(/S (alta|media|baja)/,(m,x)=>({alta:'high',media:'medium',baja:'low'})[x]+' S').replace(/AC (alta|media|baja)/,(m,x)=>({alta:'high',media:'medium',baja:'low'})[x]+' AC');
N3.forEach(d=>d.tipologia_nombre=trT(d.tipologia_nombre));TP.forEach(t=>t.tipologia_nombre=trT(t.tipologia_nombre));
const trQ=q=>q==null?q:String(q).replace('completa','complete').replace('parcial','partial').replace('indicadores','indicators');
const feat=t=>topojson.feature(t,t.objects[Object.keys(t.objects)[0]]).features.map(rewind);
const N3F=feat(N3T),PAF=feat(PAT);
const byN=new Map(N3.map(d=>[d.nuts3,d]));N3F.forEach(f=>f.d=byN.get(f.properties.nuts3));
const NF=N3F.filter(f=>f.d);
const PA=PR.map(p=>({iso:p.pais,n:p.nombre})).sort((a,b)=>a.n.localeCompare(b.n,'en'));
const pName=Object.fromEntries(PA.map(p=>[p.iso,p.n]));
const DESC=Object.fromEntries(DIC.map(d=>[d.variable,d]));
$('hnPob').textContent=Math.round(d3.sum(PR,p=>p.pob)/1e6).toLocaleString('en-GB')+' M';

/* municipios por país, bajo demanda */
const LAUC={};
async function loadPais(iso){if(LAUC[iso])return LAUC[iso];
  const [t,rows]=await Promise.all([GET.json(`data/lau/${iso}.json`),GET.csv(`data/lau_datos/${iso}.csv`)]);
  const by=new Map(rows.map(d=>[d.lau_id,d]));const F=feat(t);F.forEach(f=>f.d=by.get(f.properties.lau_id));
  return LAUC[iso]={F:F.filter(f=>f.d),rows,by}}

let ESC='europa';try{ESC=localStorage.getItem('eur_esc')||'europa'}catch(e){}
$('escala').value=ESC;
const col=k=>`${k}_${ESC}`;

/* ---- colores ---- */
const seq5=['--s0','--s1','--s2','--s3','--s4'].map(v=>`var(${v})`);
const cssv=v=>getComputedStyle(document.documentElement).getPropertyValue(v.replace(/var\((.*)\)/,'$1')).trim()||'#999';
const TC={1:'var(--t1)',2:'var(--t2)',3:'var(--t3)',4:'var(--t4)',5:'var(--t5)',6:'var(--t6)'};
const LC={AA:'var(--dvH)',BB:'var(--dvL)',AB:'color-mix(in srgb,var(--dvH) 35%,var(--paper))',BA:'color-mix(in srgb,var(--dvL) 35%,var(--paper))',ns:'var(--na)'};
const LN={AA:'High-high',BB:'Low-low',AB:'High among low',BA:'Low among high',ns:'Not significant'};
const qScale=(vals,inv)=>d3.scaleQuantile().domain(vals.filter(ok)).range(inv?seq5.slice().reverse():seq5);
const divScale=vals=>{const e=d3.extent(vals.filter(ok));const m=Math.max(Math.abs(e[0]||0),Math.abs(e[1]||0))||1;return d3.scaleQuantize([-m,m],['var(--dvH)','color-mix(in srgb,var(--dvH) 45%,var(--paper))','var(--dvM)','color-mix(in srgb,var(--dvL) 45%,var(--paper))','var(--dvL)'])};
function rampHTML(sc,fmt,label){const r=sc.range();const dm=sc.domain();
  return `<span>${esc(label)}</span><span class="sw">${r.map(c=>`<i style="background:${c}"></i>`).join('')}</span><span>${fmt(d3.min(dm))} … ${fmt(d3.max(dm))}</span>`}

/* ---- proyección ---- */
const mkProj=(feats,W,H)=>d3.geoAzimuthalEqualArea().rotate([-12,-52]).fitExtent([[6,6],[W-6,H-6]],{type:'FeatureCollection',features:feats});

/* ---- mapa SVG (NUTS3 o pocos municipios) ---- */
function drawMap(el,opt){
  const box=$(el);box.innerHTML='';
  const feats=opt.feats||NF;
  const W=Math.max(320,box.clientWidth||600),H=Math.round(W*(opt.ratio||0.92));
  const proj=mkProj(opt.fit||feats,W,H),path=d3.geoPath(proj);
  const svg=d3.select(box).append('svg').attr('viewBox',`0 0 ${W} ${H}`).attr('role','img').attr('aria-label',opt.label||'Mapa');
  svg.append('g').selectAll('path').data(PAF).join('path').attr('class','ctx').attr('d',path);
  svg.append('g').selectAll('path').data(feats).join('path').attr('class',f=>'u'+(opt.sel&&opt.sel(f)?' sel':'')).attr('d',path)
    .attr('fill',f=>opt.fill(f.d)??'var(--na)')
    .on('mousemove',(e,f)=>showTip(e,`<b>${esc(f.d.nombre)}</b> · ${esc(pName[f.d.pais]||f.d.pais)}<br>${opt.tip(f.d)}${porque(f.d)}`))
    .on('mouseleave',hideTip).on('click',(e,f)=>{hideTip();opt.click&&opt.click(f.d)});
  if(opt.bord!==false)svg.append('g').selectAll('path').data(PAF).join('path').attr('class','bord').attr('d',path);
}

/* ---- mapa canvas (municipios) ---- */
function drawCanvas(el,opt){
  const box=$(el);box.innerHTML='';
  const feats=opt.feats;const W=Math.max(320,box.clientWidth||600),H=Math.round(W*(opt.ratio||0.92));const dpr=Math.min(2,window.devicePixelRatio||1);
  const cv=document.createElement('canvas');cv.width=W*dpr;cv.height=H*dpr;cv.style.aspectRatio=`${W}/${H}`;cv.setAttribute('role','img');cv.setAttribute('aria-label',opt.label||'Map of municipalities');box.appendChild(cv);
  const pk=document.createElement('canvas');pk.width=W;pk.height=H;
  const proj=mkProj(feats,W,H);const c=cv.getContext('2d');c.scale(dpr,dpr);const p=d3.geoPath(proj,c);
  const k=pk.getContext('2d',{willReadFrequently:true});const pp=d3.geoPath(proj,k);
  c.fillStyle=cssv('var(--faint)');c.strokeStyle=cssv('var(--line)');c.lineWidth=.5;
  PAF.forEach(f=>{c.beginPath();p(f);c.fill();c.stroke()});
  const cache={};const C=v=>cache[v]||(cache[v]=cssv(v));
  const many=feats.length>4000;
  feats.forEach((f,i)=>{const fc=opt.fill(f.d);c.beginPath();p(f);c.fillStyle=fc?(fc.startsWith('var(')||fc.startsWith('color-mix')?resolve(fc):fc):C('var(--na)');c.fill();
    if(!many){c.strokeStyle=C('var(--paper)');c.lineWidth=.3;c.stroke()}
    k.beginPath();pp(f);const id=i+1;k.fillStyle=`rgb(${id&255},${(id>>8)&255},${(id>>16)&255})`;k.fill()});
  c.strokeStyle=C('var(--ink)');c.globalAlpha=.55;c.lineWidth=.7;PAF.forEach(f=>{c.beginPath();p(f);c.stroke()});c.globalAlpha=1;
  if(opt.sel){feats.filter(opt.sel).forEach(f=>{c.beginPath();p(f);c.strokeStyle=C('var(--fx)');c.lineWidth=2.2;c.stroke()})}
  const at=e=>{const r=cv.getBoundingClientRect();const x=Math.floor((e.clientX-r.left)/r.width*W),y=Math.floor((e.clientY-r.top)/r.height*H);const d=k.getImageData(x,y,1,1).data;const id=d[0]+(d[1]<<8)+(d[2]<<16);return id?feats[id-1]:null};
  cv.onmousemove=e=>{const f=at(e);if(f)showTip(e,`<b>${esc(f.d.nombre)}</b> · ${esc(pName[f.d.pais])}<br>${opt.tip(f.d)}${porque(f.d)}`);else hideTip()};
  cv.onmouseleave=hideTip;cv.onclick=e=>{const f=at(e);hideTip();if(f&&opt.click)opt.click(f.d)};
}
const rs=document.createElement('div');rs.style.display='none';document.body.appendChild(rs);
const rcache={};function resolve(v){if(rcache[v])return rcache[v];rs.style.color=v;return rcache[v]=getComputedStyle(rs).color}

/* ---- hero ---- */
{const s=d3.select('#heroMap');const pr=d3.geoAzimuthalEqualArea().rotate([-12,-52]).fitExtent([[10,6],[410,434]],{type:'FeatureCollection',features:PAF});const p=d3.geoPath(pr);
 s.selectAll('path').data(PAF).join('path').attr('class','pais pil').attr('d',p);}

const L01={V:'Index V',E:'Exposure E',S:'Sensitivity S',AC:'Adaptive capacity AC'};
const goPais=d=>{showMod('mapa');$('pMapa').value=d.pais;dMapa()};

/* ===== 01 ===== */
function d01(){const k=$('v01').value,c=col(k),inv=k==='AC';const sc=qScale(N3.map(d=>d[c]),inv);
  drawMap('m01',{fill:d=>ok(d[c])?sc(d[c]):null,tip:d=>`${L01[k]}: <b>${nf(d[c])}</b>`,label:'Map of '+L01[k],click:goPais});
  $('r01').innerHTML=rampHTML(sc,nf0,L01[k]+(inv?' (dark = less capacity)':' (dark = worse)'));
  const top=N3.filter(d=>ok(d[c])).sort((a,b)=>inv?a[c]-b[c]:b[c]-a[c]).slice(0,10);
  $('rd01').innerHTML=`The ten regions ${inv?'with the least capacity':'highest'} in ${esc(L01[k])} (${ESC==='europa'?'percentile across Europe':'percentile within country'}):`;
  $('top01').innerHTML=top.map(d=>`<div class="r3"><span>${esc(d.nombre)}</span><span style="color:var(--muted);font-size:12px">${esc(pName[d.pais])}</span><b>${nf0(d[c])}</b></div>`).join('');}
$('v01').onchange=d01;

/* ===== 02 ===== */
function d02(){const P=PR.filter(p=>ok(p.V_europa_mediana_pond)).sort((a,b)=>b.V_europa_mediana_pond-a.V_europa_mediana_pond);
  const x=v=>Math.max(0,Math.min(100,(v-10)/(90-10)*100));
  $('c02').innerHTML=P.map(p=>`<div class="r3"><span>${esc(p.nombre)}</span><div class="trk"><div class="rng" style="left:${x(p.V_europa_p10)}%;width:${x(p.V_europa_p90)-x(p.V_europa_p10)}%"></div><div class="fut" style="left:${x(p.V_ssp585_2090_europa_mediana_pond)}%"></div><div class="med" style="left:${x(p.V_europa_mediana_pond)}%"></div></div><b>${nf0(p.V_europa_mediana_pond)}</b></div>`).join('')
   +`<div class="r3"><span></span><div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted)"><span>10</span><span>50</span><span>90</span></div><span></span></div>`;}

/* ===== 03 ===== */
const TNn=Object.fromEntries(N3.filter(d=>d.tipologia_id).map(d=>[d.tipologia_id,d.tipologia_nombre]));
function spear(a,b){const r=v=>{const idx=v.map((x,i)=>[x,i]).sort((p,q)=>p[0]-q[0]);const out=Array(v.length);idx.forEach(([x,i],j)=>out[i]=j);return out};const ra=r(a),rb=r(b);const ma=d3.mean(ra),mb=d3.mean(rb);let s=0,sa=0,sb=0;for(let i=0;i<ra.length;i++){s+=(ra[i]-ma)*(rb[i]-mb);sa+=(ra[i]-ma)**2;sb+=(rb[i]-mb)**2}return s/Math.sqrt(sa*sb)}
function d03(){const box=$('c03');box.innerHTML='';const W=Math.max(300,box.clientWidth||500),H=Math.round(W*.78),m={l:38,r:10,t:10,b:34};
  const s=d3.select(box).append('svg').attr('class','ch').attr('viewBox',`0 0 ${W} ${H}`).attr('role','img').attr('aria-label','Scatter of exposure against sensitivity');
  const x=d3.scaleLinear([0,100],[m.l,W-m.r]),y=d3.scaleLinear([0,100],[H-m.b,m.t]),r=d3.scaleSqrt([0,d3.max(N3,d=>d.pob_total)],[1.2,9]);
  s.append('g').attr('class','ax').attr('transform',`translate(0,${H-m.b})`).call(d3.axisBottom(x).ticks(5));
  s.append('g').attr('class','ax').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5));
  s.append('text').attr('class','sm').attr('x',W-m.r).attr('y',H-4).attr('text-anchor','end').text('Exposure E →');
  s.append('text').attr('class','sm').attr('x',m.l+4).attr('y',m.t+10).text('↑ Sensitivity S');
  const E=col('E'),S=col('S');const D=N3.filter(d=>ok(d[E])&&ok(d[S]));
  s.append('g').selectAll('circle').data([...D].sort((a,b)=>b.pob_total-a.pob_total)).join('circle').attr('cx',d=>x(d[E])).attr('cy',d=>y(d[S])).attr('r',d=>r(d.pob_total))
   .attr('fill',d=>TC[d.tipologia_id]||'var(--c0)').attr('fill-opacity',.55)
   .on('mousemove',(e,d)=>showTip(e,`<b>${esc(d.nombre)}</b> · ${esc(pName[d.pais])}<br>E ${nf0(d[E])} · S ${nf0(d[S])} · AC ${nf0(d[col('AC')])}<br>${esc(d.tipologia_nombre||'')}`)).on('mouseleave',hideTip).on('click',(e,d)=>goPais(d));
  const rho=spear(D.map(d=>d[E]),D.map(d=>d[S]));
  $('t03').textContent=`Exposure is barely related to sensitivity (ρ = ${nf(rho,2)} across regions)`;
  $('rd03').innerHTML=Object.entries(TNn).sort().map(([k,n])=>`<span style="white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${TC[k]};margin-right:5px"></i>${esc(n)}</span>`).join(' &nbsp; ');}

/* ===== 04 ===== */
function d04(){const C=CORR.filter(c=>c.ambito===ESC);
  const g=(grp,a,b)=>{const r=C.find(c=>c.grupo===grp&&((c.a===a&&c.b===b)||(c.a===b&&c.b===a)));return r?r.spearman:null};
  const rows=[['todos','All']].concat(PA.map(p=>[p.iso,p.n]));
  const cell=v=>`<td style="color:${v==null?'var(--muted)':Math.abs(v)>=.7?'var(--dvH)':'var(--ink)'};font-weight:${v!=null&&Math.abs(v)>=.7?650:400}">${v==null?'—':nf(v,2)}</td>`;
  $('c04').innerHTML=`<thead><tr><th>Country</th><th>E–S</th><th>E–AC</th><th>S–AC</th></tr></thead><tbody>${rows.map(([k,n])=>`<tr style="cursor:default"><td>${esc(n)}</td>${cell(g(k,'E','S'))}${cell(g(k,'E','AC'))}${cell(g(k,'S','AC'))}</tr>`).join('')}</tbody>`;
  const ea=g('todos','E','AC');$('t04').textContent=`More heat, less adaptive capacity: ρ(E, AC) = ${nf(ea,2)} ${ESC==='europa'?'across Europe':'within countries'}`;}

/* ===== 05 ===== */
function d05(){drawMap('m05',{fill:d=>TC[d.tipologia_id],tip:d=>esc(d.tipologia_nombre||'—'),label:'Typology map',click:goPais});
  const G=d3.rollups(N3.filter(d=>d.tipologia_id),v=>({n:v.length,pob:d3.sum(v,d=>d.pob_total),E:d3.mean(v,d=>d.E_europa),S:d3.mean(v,d=>d.S_europa),AC:d3.mean(v,d=>d.AC_europa),V:d3.mean(v,d=>d.V_europa),nom:v[0].tipologia_nombre,
    paises:d3.rollups(v,w=>d3.sum(w,d=>d.pob_total),d=>d.pais).sort((a,b)=>b[1]-a[1]).slice(0,4).map(a=>pName[a[0]]).join(', ')}),d=>d.tipologia_id).sort((a,b)=>b[1].V-a[1].V);
  $('c05').innerHTML=G.map(([id,t])=>`<div class="tipo" style="border-left:5px solid ${TC[id]}"><h4>${esc(t.nom)}</h4>
   <div style="font-size:13px;color:var(--muted)">${nf0(t.n)} regions · ${nf(t.pob/1e6,1)} M inhabitants</div>
   <div class="comp" style="margin-top:8px"><div><span>E</span><b>${nf0(t.E)}</b></div><div><span>S</span><b>${nf0(t.S)}</b></div><div><span>AC</span><b>${nf0(t.AC)}</b></div></div>
   <div style="font-size:12.5px;margin-top:6px">mean V ${nf0(t.V)} · ${esc(t.paises)}</div></div>`).join('');
  const top=G[0][1];$('t05').textContent=`“${top.nom}”: ${nf(top.pob/1e6,0)} million people in the regions with the most heat and the least capacity`;}

/* ===== 06 ===== */
function d06(){drawMap('m06',{fill:d=>LC[d.lisa_cluster]||LC.ns,tip:d=>`${esc(LN[d.lisa_cluster]||'—')} (p = ${nf(d.lisa_p,2)})`,label:'LISA map',click:goPais});
  $('r06').innerHTML=['AA','BB','ns'].map(k=>`<span><i style="display:inline-block;width:11px;height:11px;border-radius:2px;background:${LC[k]};margin-right:5px;vertical-align:-1px"></i>${LN[k]}</span>`).join(' ');
  const P=PR.filter(p=>p.n_lisa_AA>0).sort((a,b)=>b.n_lisa_AA-a.n_lisa_AA),mx=d3.max(P,p=>p.n_lisa_AA);
  $('c06').innerHTML='<p class="q" style="margin-top:8px"><em>High-high municipalities by country</em></p>'+P.map(p=>`<div class="r3"><span>${esc(p.nombre)}</span><div><div class="bar" style="width:${p.n_lisa_AA/mx*100}%"></div></div><b>${nf0(p.n_lisa_AA)}</b></div>`).join('');
  const naa=N3.filter(d=>d.lisa_cluster==='AA').length;$('t06').textContent=`${naa} regions form high-high clusters, from southern Iberia to Greece and the lower Danube`;}

/* ===== 07 ===== */
const L07={tx35:['Days with Tmax > 35 °C','days',0],tx30:['Days with Tmax > 30 °C','days',0],tn20:['Nights with Tmin > 20 °C','nights',0],tasmax_mean:['Mean annual Tmax','°C',1],prtot:['Annual rainfall','mm',0]};
const wmed=(arr,f,w=d=>d.pob_total)=>{const a=arr.filter(d=>ok(f(d))&&ok(w(d))).sort((x,y)=>f(x)-f(y));const t=d3.sum(a,w);let c=0;for(const d of a){c+=w(d);if(c>=t/2)return f(d)}return null};
function d07(){const k=$('v07').value,s=$('s07').value,c=`nex_d_${s}_${k}`,[lab,u,dd]=L07[k];
  const vals=N3.map(d=>d[c]);const sc=k==='prtot'?divScale(vals):qScale(vals);
  drawMap('m07',{fill:d=>ok(d[c])?sc(d[c]):null,tip:d=>`${esc(lab)}: today <b>${nf(d['nex_hist_'+k],dd)}</b>, change <b>${sgn(d[c],dd)}</b> ${u}`,label:'Climate change map',click:goPais});
  const ext=d3.extent(vals.filter(ok));
  $('r07').innerHTML=`<span>Change in ${esc(lab.charAt(0).toLowerCase()+lab.slice(1))}</span><span class="sw">${sc.range().map(x=>`<i style="background:${x}"></i>`).join('')}</span><span>${sgn(ext[0],dd)} … ${sgn(ext[1],dd)} ${u}</span>`;
  const P=PA.map(p=>({n:p.n,v:wmed(N3.filter(d=>d.pais===p.iso),d=>d[c])})).filter(p=>ok(p.v)).sort((a,b)=>b.v-a.v),mx=d3.max(P,p=>Math.abs(p.v))||1;
  $('c07').innerHTML=P.map(p=>`<div class="r3"><span>${esc(p.n)}</span><div><div style="height:14px;border-radius:3px;width:${Math.abs(p.v)/mx*100}%;background:${p.v<0?'var(--dvL)':'var(--accent)'}"></div></div><b>${sgn(p.v,dd)}</b></div>`).join('');
  const sl=$('s07').selectedOptions[0].textContent;
  $('t07').textContent=`Under ${sl}, ${P[0].n} and ${P[1].n} change most in ${lab.charAt(0).toLowerCase()+lab.slice(1)} (${sgn(P[0].v,dd)} and ${sgn(P[1].v,dd)} ${u})`;}
$('v07').onchange=d07;$('s07').onchange=d07;

/* ===== 08 ===== */
function d08(){const S=[['V_europa_mediana_pond','Today'],['V_ssp245_2050_europa_mediana_pond','SSP2-4.5 2050'],['V_ssp245_2090_europa_mediana_pond','SSP2-4.5 2090'],['V_ssp585_2050_europa_mediana_pond','SSP5-8.5 2050'],['V_ssp585_2090_europa_mediana_pond','SSP5-8.5 2090']];
  const P=PR.filter(p=>ok(p.V_europa_mediana_pond)).sort((a,b)=>b.V_ssp585_2090_europa_mediana_pond-a.V_ssp585_2090_europa_mediana_pond);
  $('c08').innerHTML=`<thead><tr><th>Country</th>${S.map(s=>`<th>${s[1]}</th>`).join('')}<th>Max. change</th></tr></thead><tbody>${P.map(p=>`<tr style="cursor:default"><td>${esc(p.nombre)}</td>${S.map(s=>`<td>${nf0(p[s[0]])}</td>`).join('')}<td><b>${sgn(p.V_ssp585_2090_europa_mediana_pond-p.V_europa_mediana_pond,1)}</b></td></tr>`).join('')}</tbody>`;
  const dv=P.map(p=>({n:p.nombre,v:p.V_ssp585_2090_europa_mediana_pond-p.V_europa_mediana_pond})).sort((a,b)=>b.v-a.v);
  const hi=P.filter(p=>p.V_europa_mediana_pond>=65).map(p=>({n:p.nombre,v:p.V_ssp585_2090_europa_mediana_pond-p.V_europa_mediana_pond})).sort((a,b)=>a.v-b.v).slice(0,2);
  $('t08').textContent=`Under SSP5-8.5 by 2090 the index rises most in ${dv[0].n}, ${dv[1].n} and ${dv[2].n} (about +${nf0(dv[2].v)} points); in the south-east, already hot, it rises little (${hi.map(h=>h.n+' '+sgn(h.v,1)).join(', ')})`;}

/* ===== 09 ===== */
function d09(){const P=PR.filter(p=>ok(p.mc_prob_media_seguir_quintil)).sort((a,b)=>b.mc_prob_media_seguir_quintil-a.mc_prob_media_seguir_quintil);
  $('c09').innerHTML=P.map(m=>`<div class="r3"><span>${esc(m.nombre)}</span><div><div class="bar" style="width:${m.mc_prob_media_seguir_quintil*100}%"></div></div><b>${nf(m.mc_prob_media_seguir_quintil,2)}</b></div>`).join('');
  const med=d3.median(P,p=>p.mc_prob_media_seguir_quintil);$('t09').textContent=`Top-quintile municipalities stay there in ${nf0(med*100)} % of draws (median across countries)`;}

/* ===== 11 ===== */
function d11(){const k=$('v11').value;const f=fillFor(k,N3);
  drawMap('m11',{fill:f.fill,tip:d=>`${esc(d.nombre)}<br>${f.tip(d)}`,label:'Map of '+IL[k][1],click:goPais});$('r11').innerHTML=f.ramp;
  const B=d3.rollups(N3.filter(d=>ok(d.refugio_pob_sin_ninguno)),v=>d3.sum(v,d=>d.refugio_pob_sin_ninguno),d=>d.pais).map(([p,v])=>({n:pName[p]||p,v})).sort((a,b)=>b.v-a.v).slice(0,15);const mx=B.length?B[0].v:1;
  $('c11').innerHTML='<p class="q"><em>People with no refuge nearby, millions (municipalities with an urban area)</em></p>'+B.map(m=>`<div class="r3"><span>${esc(m.n)}</span><div><div class="bar" style="width:${m.v/mx*100}%"></div></div><b>${nf(m.v/1e6,1)}</b></div>`).join('');}
$('v11').onchange=d11;

/* ===== Mapa ===== */
const IND=[['V','Index V',1],['E','Exposure E',1],['S','Sensitivity S',1],['AC','Adaptive capacity AC',1,1],
 ['V_ssp245_2050','V under SSP2-4.5 · 2050',1],['V_ssp245_2090','V under SSP2-4.5 · 2090',1],['V_ssp585_2050','V under SSP5-8.5 · 2050',1],['V_ssp585_2090','V under SSP5-8.5 · 2090',1],
 ['tipologia','Typology (k-means)'],['lisa','LISA clusters'],
 ['pct_65mas','% aged 65+'],['pct_menores15','% under 15'],['pct_nacidos_fuera','% born abroad'],['censo_n2_pct_65mas_viven_solos','% of older people living alone (NUTS2)'],['censo_pct_viviendas_antes_1981','% dwellings built before 1981 (NUTS3)'],['renta_indice_europa','Income (index, provisional)',0,1],
 ['densidad_hab_km2','Density (inh/km²)'],['min_hospital','Minutes to hospital'],['pct_pob_mas30min','% population over 30 min from hospital'],
 ['dias_tx35','Days > 35 °C (E-OBS 1991–2020)'],['dias_tx30','Days > 30 °C (E-OBS 1991–2020)'],['noches_tn20','Nights > 20 °C (E-OBS 1991–2020)'],['tx_verano_media','Mean summer Tmax (E-OBS)'],
 ['nex_d_ssp585_2090_tx35','Change in days > 35 °C, SSP5-8.5 2090'],['nex_d_ssp585_2090_tn20','Change in nights > 20 °C, SSP5-8.5 2090'],
 ['fluvial_rp100_pct_pob','% population in flood zone (100 yr)'],['costera_rp50_pct_pob','% population in coastal flood zone (50 yr)'],['quemado_2016_2025_pct_area','% area burnt 2016–2025'],
 ['sellado_pct_donde_vive_pob','% sealed soil where people live'],['arbolado_pct_donde_vive_pob','% tree cover where people live',0,1],
 ['pm25','PM2.5 (µg/m³, CAMS 2020–2023)'],['no2','NO2 (µg/m³)'],['o3_md8','O3, 8-h max (µg/m³)'],
 ['eu_n2_tasa_empleo_20_64','Employment rate 20–64 (NUTS2)',0,1],['eu_n2_tasa_paro_15_74','Unemployment rate (NUTS2)'],['eu_pib_hab_PPS_EU27_2020_HAB','GDP per capita (PPS, NUTS3)',0,1],
 ['suhi_noche','Night-time heat island, summer (°C, surface)'],['suhi_dia','Daytime heat island, summer (°C, surface)'],
 ['prioridad_refugio_suhi','Refuge priority: heat island only',2],['prioridad_refugio_vuln','Refuge priority: with vulnerability',2],['cambio_rango','Change in priority when vulnerability is added',2],
 ['refugio_pct_pob_alguno','% of people with a refuge nearby',0,1],['refugio_pob_sin_ninguno','People with no refuge nearby'],
 ['sombra_total_pct','% of urban ground in shade',0,1],['sombra_arboles_pct','% of urban ground in tree shade',0,1],
 ['utci_dias_mas32','Days with strong heat stress (UTCI > 32 °C)'],['utci_noches_mas26','Nights with UTCI > 26 °C'],
 ['lst_dia_verano','Land surface temperature, summer day (°C)'],['lst_noche_verano','Land surface temperature, summer night (°C)'],['ndvi_verano','Summer greenness (NDVI)',0,1],
 ['seq_cdi_aviso_alerta_2012_2025_pct','% of time under drought watch or warning, 2012–2025'],
 ['ghsl_altura_media_m','Mean building height (m)'],['edif_pct_antes_1981','% of buildings before 1981'],
 ['mun_exc_verano_2022_pct','Excess deaths, summer 2022 (%, municipality; IT and FR)'],['reg_exc_verano_2022_pct','Excess deaths, summer 2022 (%, region)'],
 ['cui_ess11_cuida_pct','Cares for someone (%, ESS 2023/24, region)'],['cui_eige22_cuida_pct','Cares for someone (%, EIGE 2022, region)'],
 ['cli_ess8_preocupa_energia_cara_pct','Worried energy is too expensive (%, ESS 2016/17, region)'],['cli_ess11_preocupa_clima_pct','Very worried about climate (%, ESS 2023/24, region)'],
 ['ine_ecv2025_dificultad_fin_de_mes_pct','Difficulty making ends meet (%, INE 2025, region)'],['ine_ecv2025_sin_gastos_imprevistos_pct','Cannot face an unexpected expense (%, INE 2025, region)'],['ine_eese2020_cuida_pct','Cares for an older or ill person (%, INE 2020, region)']];
IND.push(['ctx_agr',"Farm workers per 100 people (NUTS3 regions only)"],['ctx_ac',"% homes with air conditioning, 2020 (55 km cells)"]);
const IL=Object.fromEntries(IND.map(i=>[i[0],i]));
$('vMapa').innerHTML=IND.map(i=>`<option value="${i[0]}">${esc(i[1])}</option>`).join('');
const opts=PA.map(p=>`<option value="${p.iso}">${esc(p.n)}</option>`).join('');
$('pMapa').insertAdjacentHTML('beforeend',opts);$('pFicha').innerHTML=opts;$('pDatos').insertAdjacentHTML('beforeend',PA.map(p=>`<option value="${p.iso}">Municipalities of ${esc(p.n)}</option>`).join(''));
$('pFicha').value='ES';
function fillFor(k,rows){const [key,lab,isPct,inv]=IL[k];
  if(k==='tipologia')return{fill:d=>TC[d.tipologia_id],tip:d=>esc(d.tipologia_nombre||TPn[d.tipologia_id]||'—'),ramp:Object.entries(TC).map(([i,c])=>`<span><i style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${c};margin-right:5px"></i>${esc(rows===N3?(TNn[i]||''):(TPn[i]||''))}</span>`).filter(s=>!s.endsWith('</i></span>')).join(' '),c:null};
  if(k==='lisa')return{fill:d=>LC[d.lisa_cluster]||LC.ns,tip:d=>esc(LN[d.lisa_cluster]||'—'),ramp:['AA','BB','ns'].map(x=>`<span><i style="display:inline-block;width:11px;height:11px;border-radius:2px;background:${LC[x]};margin-right:5px"></i>${LN[x]}</span>`).join(' '),c:null};
  const c=isPct===2?(ESC==='pais'?key+'_pais':key):isPct?col(key):key;
  if(key==='cambio_rango'){const dsc=divScale(rows.map(d=>d[c]));return{c,inv:0,fill:d=>ok(d[c])?dsc(-d[c]):null,tip:d=>`${esc(lab)}: <b>${sgn(d[c],0)}</b>`,ramp:`<span>${esc(lab)}</span><span class="sw">${dsc.range().slice().reverse().map(x=>`<i style="background:${x}"></i>`).join('')}</span><span>falls … rises</span>`}}
  const sc=qScale(rows.map(d=>d[c]),inv);
  return{c,inv,fill:d=>ok(d[c])?sc(d[c]):null,tip:d=>`${esc(lab)}: <b>${nf(d[c])}</b>`,ramp:rampHTML(sc,v=>nf(v,isPct?0:1),lab+(inv?' (dark = worse)':''))}}
const TPn=Object.fromEntries(TP.map(t=>[t.tipologia_id,t.tipologia_nombre]));
let mapTok=0;
async function dMapa(){const k=$('vMapa').value,iso=$('pMapa').value,tok=++mapTok;
  if(!iso){const f=fillFor(k,N3);drawMap('mMapa',{fill:f.fill,tip:f.tip,label:'NUTS3 map',click:goPais});$('rMapa').innerHTML=f.ramp;
    $('rdMapa').textContent='1,428 NUTS3 regions. Choose a country under “Area” to see its municipalities.';topList(N3,f,null);return}
  $('mMapa').innerHTML='<p class="loading">Loading municipalities…</p>';
  const P=await loadPais(iso);if(tok!==mapTok)return;
  const f=fillFor(k,P.rows);drawCanvas('mMapa',{feats:P.F,fill:f.fill,tip:f.tip,click:d=>openFicha(d.pais,d.lau_id),label:'Municipalities of '+pName[iso]});
  $('rMapa').innerHTML=f.ramp;$('rdMapa').textContent=`${P.rows.length.toLocaleString('en-GB')} municipalities of ${pName[iso]}. Click one to open its profile.`;topList(P.rows,f,iso)}
function topList(rows,f,iso){if(!f.c){$('topMapa').innerHTML='';return}
  const top=rows.filter(d=>ok(d[f.c])).sort((a,b)=>f.inv?a[f.c]-b[f.c]:b[f.c]-a[f.c]).slice(0,10);
  $('topMapa').innerHTML=`<p class="q"><em>The ten ${f.inv?'lowest':'highest'}</em></p>`+top.map(d=>`<div class="r3" ${iso?`style="cursor:pointer" data-l="${esc(d.lau_id)}"`:''}><span>${esc(d.nombre)}</span><span style="color:var(--muted);font-size:12px">${esc(pName[d.pais])}</span><b>${nf(d[f.c],IL[$('vMapa').value][2]?0:1)}</b></div>`).join('');
  $('topMapa').querySelectorAll('[data-l]').forEach(n=>n.onclick=()=>openFicha(iso,n.dataset.l))}
$('vMapa').onchange=dMapa;$('pMapa').onchange=dMapa;

/* ===== Ficha ===== */
let FSEL=null;
async function openFicha(iso,id){showMod('ficha');$('pFicha').value=iso;const P=await loadPais(iso);const d=P.by.get(id);if(!d)return;FSEL=d;$('qFicha').value=d.nombre;$('sFicha').innerHTML='';renderFicha(P,d)}
const KV=[['Population',['pob_total','densidad_hab_km2']],['Sensitivity',['pct_65mas','pct_menores15','pct_nacidos_fuera','censo_n2_pct_65mas_viven_solos','censo_pct_viviendas_antes_1981','renta_indice_europa']],
 ['Observed and future climate',['dias_tx35','dias_tx30','noches_tn20','tx_verano_media','nex_d_ssp585_2090_tx35','nex_d_ssp585_2090_tn20']],['Hazards and environment',['fluvial_rp100_pct_pob','costera_rp50_pct_pob','quemado_2016_2025_pct_area','sellado_pct_donde_vive_pob','arbolado_pct_donde_vive_pob','pm25','no2','o3_md8']],
 ['Adaptive capacity',['min_hospital','pct_pob_mas30min','eu_n2_tasa_empleo_20_64','eu_n2_tasa_paro_15_74','eu_pib_hab_PPS_EU27_2020_HAB']],
 ['Urban heat, shade and refuges',['suhi_noche','suhi_dia','sombra_total_pct','sombra_arboles_pct','prioridad_refugio_suhi','prioridad_refugio_vuln','cambio_rango','refugio_pct_pob_alguno','refugio_pob_sin_ninguno']],
 ['Heat stress, surface and drought',['utci_dias_mas32','utci_noches_mas26','lst_dia_verano','lst_noche_verano','ndvi_verano','seq_cdi_aviso_alerta_2012_2025_pct','ghsl_altura_media_m','edif_pct_antes_1981']],
 ['Health and surveys (value for the whole region)',['mun_exc_verano_2022_pct','reg_exc_verano_2022_pct','cui_ess11_cuida_pct','cui_eige22_cuida_pct','cli_ess8_preocupa_energia_cara_pct','cli_ess11_preocupa_clima_pct','ine_ecv2025_dificultad_fin_de_mes_pct','ine_ecv2025_sin_gastos_imprevistos_pct','ine_eese2020_cuida_pct']]];
KV.push(["Housing and conflict, outside the index",["ctx_ac","ctx_conf_n","ctx_conf_m"]]);
const CXL={ctx_conf_n:"Organised violence events, 2016–2025",ctx_conf_m:"Deaths from organised violence, 2016–2025"};
const LBL=k=>CXL[k]||(IL[k]&&IL[k][1])||({pob_total:'Inhabitants',densidad_hab_km2:'Density (inh/km²)'})[k]||(DESC[k]&&DESC[k].descripcion)||k;
function renderFicha(P,d){
  $('fNom').textContent=d.nombre;
  $('fSub').innerHTML=`${esc(pName[d.pais])} · NUTS3 ${esc((byN.get(d.nuts3)||{}).nombre||d.nuts3)} · ${esc(d.lau_id)}<br>${esc(TPn[d.tipologia_id]||'')}${d.lisa_cluster&&d.lisa_cluster!=='ns'?' · LISA '+esc(LN[d.lisa_cluster]):''} · ${esc(trQ(d.calidad_S)||'')} · income: ${esc(d.calidad_renta||'—')}`;
  $('fComp').innerHTML=['V','E','S','AC'].map(k=>`<div><span>${L01[k]} (${ESC==='europa'?'Europe':'country'})</span><b>${nf0(d[col(k)])}</b></div>`).join('')+`<div><span>V SSP5-8.5 2090</span><b>${nf0(d[col('V_ssp585_2090')])}</b></div><div><span>Prob. top quintile (Monte Carlo)</span><b>${nf(d['mc_prob_quintil_sup_'+ESC],2)}</b></div>`;
  $('fKv').innerHTML=`<span></span><i>municipality</i><i>country median</i>`+KV.map(([h,ks])=>`<h5>${esc(h)}</h5>`+ks.map(k=>`<span>${esc(LBL(k))}</span><b>${nf(d[k],['pob_total','refugio_pob_sin_ninguno','ctx_conf_n','ctx_conf_m'].includes(k)?0:1)}</b><i>${nf(d3.median(P.rows,r=>r[k]),['pob_total','refugio_pob_sin_ninguno','ctx_conf_n','ctx_conf_m'].includes(k)?0:1)}</i>`).join('')).join('');
  const reg=P.F.filter(f=>f.d.nuts3===d.nuts3);const c=col('V');const sc=qScale(P.rows.map(r=>r[c]));
  drawMap('mFicha',{feats:reg,fit:reg,fill:r=>ok(r[c])?sc(r[c]):null,tip:r=>`V: <b>${nf0(r[c])}</b>`,sel:f=>f.d.lau_id===d.lau_id,click:r=>openFicha(r.pais,r.lau_id),ratio:.8,bord:false,label:'Municipalities in the same NUTS3 region'});}
let FP=null;
async function fichaPais(){const iso=$('pFicha').value;$('sFicha').innerHTML='<p class="loading">Loading municipalities…</p>';FP=await loadPais(iso);$('sFicha').innerHTML='';$('qFicha').value='';
  const top=[...FP.rows].filter(r=>ok(r[col('V')])).sort((a,b)=>b.pob_total-a.pob_total)[0];if(top)openFicha(iso,top.lau_id)}
$('pFicha').onchange=fichaPais;
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
$('qFicha').oninput=async()=>{const q=norm($('qFicha').value.trim());if(q.length<2){$('sFicha').innerHTML='';return}
  const P=await loadPais($('pFicha').value);const m=P.rows.filter(r=>norm(r.nombre).includes(q)||norm(r.lau_id).includes(q)).sort((a,b)=>b.pob_total-a.pob_total).slice(0,30);
  $('sFicha').innerHTML=m.map(r=>`<button type="button" data-l="${esc(r.lau_id)}">${esc(r.nombre)} <span style="color:var(--muted)">· ${esc((byN.get(r.nuts3)||{}).nombre||'')} · ${nf0(r.pob_total)} inh.</span></button>`).join('')||'<p class="loading">No results</p>';
  $('sFicha').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>openFicha($('pFicha').value,b.dataset.l))};

/* ===== Datos ===== */
let TSORT={k:'V',d:-1};
async function dDatos(){const iso=$('pDatos').value;const rows=iso?(await loadPais(iso)).rows:N3;const q=norm($('qDatos').value.trim());
  const C=[['nombre','Name'],[iso?'nuts3':'pais',iso?'NUTS3':'Country'],['pob_total','Inhabitants'],['V','V'],['E','E'],['S','S'],['AC','AC'],['V_ssp585_2090','V 2090 (SSP5-8.5)'],['pct_65mas','% 65+'],['min_hospital','Min. to hospital'],['dias_tx35','Days > 35 °C'],['suhi_noche','Night heat island (°C)'],['prioridad_refugio_vuln','Refuge priority']];
  const key=k=>['V','E','S','AC','V_ssp585_2090'].includes(k)?col(k):k;
  let R=rows.filter(r=>!q||norm(r.nombre).includes(q)||norm(r.lau_id||r.nuts3).includes(q));
  const sk=key(TSORT.k);R=R.sort((a,b)=>{const x=a[sk],y=b[sk];if(!ok(x)&&!ok(y))return String(x??'').localeCompare(String(y??''))*TSORT.d;if(!ok(x))return 1;if(!ok(y))return -1;return (x-y)*TSORT.d});
  $('nDatos').textContent=`${R.length.toLocaleString('en-GB')} rows`;
  $('tDatos').innerHTML=`<thead><tr>${C.map(([k,l])=>`<th data-k="${k}" style="cursor:pointer">${esc(l)}${TSORT.k===k?(TSORT.d<0?' ↓':' ↑'):''}</th>`).join('')}</tr></thead><tbody>${R.slice(0,400).map(r=>`<tr ${iso?`data-l="${esc(r.lau_id)}" style="cursor:pointer"`:''}>${C.map(([k])=>`<td>${k==='nombre'?esc(r.nombre):k==='pais'?esc(pName[r.pais]):k==='nuts3'?esc((byN.get(r.nuts3)||{}).nombre||r.nuts3):nf(r[key(k)],['pob_total'].includes(k)||['V','E','S','AC','V_ssp585_2090'].includes(k)?0:1)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('tDatos').querySelectorAll('th').forEach(th=>th.onclick=()=>{const k=th.dataset.k;TSORT=TSORT.k===k?{k,d:-TSORT.d}:{k,d:k==='nombre'?1:-1};dDatos()});
  $('tDatos').querySelectorAll('[data-l]').forEach(tr=>tr.onclick=()=>openFicha(iso,tr.dataset.l));}
$('pDatos').onchange=dDatos;$('qDatos').oninput=dDatos;

/* ===== módulos ===== */
const CXI18N={"v": {"agr": ["Farm work", "per 100 people", "Where most people work the land: {a} ({va} farm workers per 100 people) and {b} ({vb})", "Farm workers aged 15 and over per 100 inhabitants, not per 100 workers. 2020 model with 9 km cells. Shown by NUTS3 region: by municipality it would nearly always be a share of a single cell.", "Farm workers per 100 people"], "ac": ["Homes with air conditioning", "%", "According to the model, air conditioning reaches most homes in {a} ({va}%) and {b} ({vb}%)", "2020 model with cells of about 55 km, estimated partly from income and climate. Compared with censuses and surveys, it is often wrong: in Nepal it gives 17% and the 2021 census under 1%; in the USA it gives 66% and the official 2023 estimate 93%. Use it to compare regions; “Map” shows it by municipality, but neighbours share a value.", "% of homes, population-weighted mean"], "conf_m": ["Deaths from organised violence, 2016–2025", "deaths", "Relative to population, organised violence has killed most people in {a} and {b}", "Sum for 2016–2025 of deaths in events located in each unit (UCDP). Zero means no event is located there, not that none happened: many are known only by province or country and are not counted.", "Located deaths per 100,000 people, 2016–2025"], "conf_n": ["Organised violence events, 2016–2025", "events", "Relative to population, violent events are most frequent in {a} and {b}", "Events with at least one death located in each unit (UCDP, 2016–2025). Those the source places only by province or country are not counted.", "Located events per 100,000 people, 2016–2025"]}, "tot": "{n} in total", "nd": "no data", "sin": "Not enough data:", "pp": "areas", "pais": "Country", "int": "Debt interest, % of public revenue", "deu": "Public debt, % of GDP", "el": "With electricity, % of population", "ps": "With at least one social benefit, % of population", "ge": "Government effectiveness (−2.5 to 2.5)", "tp": "Debt interest takes {va}% of public revenue in {a} and {vb}% in {b}", "tp0": "Debt, social protection and government by country"};
const cxS=a=>{const z=a.filter(v=>v===0).length;if(!z||z<a.length*.15||z===a.length)return qScale(a);const q=d3.scaleQuantile().domain(a.filter(v=>v>0)).range(seq5.slice(1)),f=v=>v===0?seq5[0]:q(v);f.range=()=>seq5;f.domain=()=>a;return f};
const CXA={en:true,D:N3,pob:d=>d.pob_total,groups:PA.map(p=>({id:p.iso,n:p.n})),grp:d=>d.pais,scale:cxS,ramp:rampHTML,map:(el,o)=>drawMap(el,{...o,click:goPais}),paises:[{"n": "Albania", "ps": 78.1, "ps_y": "2021", "ge": 0.471, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Austria", "int": 3.13, "int_y": "2025", "deu": 80.7, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.54, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Belgium", "int": 4.6, "int_y": "2025", "deu": 108.0, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.32, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Bulgaria", "int": 2.05, "int_y": "2025", "deu": 29.9, "deu_y": "2025", "ps": 82.8, "ps_y": "2022", "ge": 0.126, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Bosnia and Herzegovina", "ps": 54.5, "ps_y": "2021", "ge": -0.476, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Switzerland", "int": 0.752, "int_y": "2025", "ps": 100.0, "ps_y": "2021", "ge": 1.97, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Cyprus", "int": 2.65, "int_y": "2025", "deu": 52.3, "deu_y": "2025", "ps": 98.8, "ps_y": "2022", "ge": 0.833, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Czechia", "int": 3.16, "int_y": "2025", "deu": 44.2, "deu_y": "2025", "ps": 78.9, "ps_y": "2023", "ge": 1.24, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Germany", "int": 2.29, "int_y": "2025", "deu": 62.8, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.49, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Denmark", "int": 1.32, "int_y": "2023", "deu": 27.2, "deu_y": "2025", "ps": 100.0, "ps_y": "2023", "ge": 1.96, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Spain", "int": 5.57, "int_y": "2025", "deu": 100.0, "deu_y": "2025", "ps": 78.1, "ps_y": "2022", "ge": 1.13, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Estonia", "int": 1.11, "int_y": "2025", "deu": 24.0, "deu_y": "2025", "ps": 97.0, "ps_y": "2022", "ge": 1.5, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Finland", "int": 3.01, "int_y": "2025", "deu": 88.4, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.94, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "France", "int": 4.21, "int_y": "2025", "deu": 116.0, "deu_y": "2025", "ps": 99.4, "ps_y": "2021", "ge": 1.21, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "United Kingdom", "ps": 93.6, "ps_y": "2023", "ge": 1.23, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Greece", "int": 6.31, "int_y": "2025", "deu": 145.0, "deu_y": "2025", "ps": 84.6, "ps_y": "2023", "ge": 0.322, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Croatia", "int": 2.98, "int_y": "2025", "deu": 55.7, "deu_y": "2025", "ps": 81.4, "ps_y": "2022", "ge": 0.77, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Hungary", "int": 8.83, "int_y": "2025", "deu": 74.4, "deu_y": "2025", "ps": 89.0, "ps_y": "2022", "ge": 0.47, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Ireland", "int": 2.02, "int_y": "2025", "deu": 34.8, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.63, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Iceland", "int": 10.8, "int_y": "2025", "ps": 81.9, "ps_y": "2023", "ge": 1.55, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Italy", "int": 8.01, "int_y": "2025", "deu": 137.0, "deu_y": "2025", "ps": 88.8, "ps_y": "2022", "ge": 0.925, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Liechtenstein", "ps": 92.0, "ps_y": "2021", "ge": 1.64, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Lithuania", "int": 2.3, "int_y": "2025", "deu": 39.3, "deu_y": "2025", "ps": 99.9, "ps_y": "2022", "ge": 1.24, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Luxembourg", "int": 0.737, "int_y": "2025", "deu": 26.0, "deu_y": "2025", "ps": 100.0, "ps_y": "2021", "ge": 1.98, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Latvia", "int": 2.54, "int_y": "2025", "deu": 46.2, "deu_y": "2025", "ps": 99.4, "ps_y": "2022", "ge": 0.829, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "North Macedonia", "ps": 50.5, "ps_y": "2022", "ge": 0.197, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Malta", "int": 3.44, "int_y": "2025", "deu": 46.3, "deu_y": "2025", "ps": 86.7, "ps_y": "2021", "ge": 0.763, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Montenegro", "ps": 72.2, "ps_y": "2022", "ge": 0.471, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Netherlands", "int": 1.67, "int_y": "2025", "deu": 44.7, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.74, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Norway", "int": 2.47, "int_y": "2025", "ps": 99.3, "ps_y": "2023", "ge": 1.84, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Poland", "int": 5.75, "int_y": "2025", "deu": 59.6, "deu_y": "2025", "ps": 84.2, "ps_y": "2023", "ge": 0.796, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Portugal", "int": 4.54, "int_y": "2025", "deu": 89.2, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.02, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Romania", "int": 7.9, "int_y": "2025", "deu": 58.9, "deu_y": "2025", "ps": 79.8, "ps_y": "2022", "ge": 0.371, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Serbia", "ps": 65.4, "ps_y": "2022", "ge": 0.0328, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Slovakia", "int": 3.58, "int_y": "2025", "deu": 60.5, "deu_y": "2025", "ps": 93.1, "ps_y": "2022", "ge": 0.582, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Slovenia", "int": 2.73, "int_y": "2025", "deu": 65.1, "deu_y": "2025", "ps": 97.0, "ps_y": "2022", "ge": 1.1, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Sweden", "int": 1.3, "int_y": "2025", "deu": 35.1, "deu_y": "2025", "ps": 100.0, "ps_y": "2022", "ge": 1.82, "ge_y": "2025", "el": 100.0, "el_y": "2024"}, {"n": "Kosovo", "ps": 60.8, "ps_y": "2022", "ge": -0.121, "ge_y": "2025"}]};

/* ===== Contexto: trabajo agrario, aire acondicionado, asentamientos, conflicto y datos nacionales (fuera de V) ===== */
const CX=(()=>{const L=CXI18N,o=CXA,ok=v=>v!=null&&v!==''&&!isNaN(v),$=id=>document.getElementById(id);
 const LOC=o.en?'en-GB':'es-ES',nf=(v,d=1)=>ok(v)?(+v).toLocaleString(LOC,{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'}).replace(/^-/,'−'):'—',P=o.en?'%':'\u00a0%';
 const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const K=Object.keys(L.v).filter(k=>o.D.some(d=>ok(d['ctx_'+k])&&d['ctx_'+k]>0));
 const agg=(R,k)=>{const Q=R.filter(d=>ok(d['ctx_'+k])&&o.pob(d)>0),w=d3.sum(Q,o.pob);if(!w||w<.5*d3.sum(R,o.pob))return null;return k.startsWith('conf')?d3.sum(Q,d=>d['ctx_'+k])/w*1e5:d3.sum(Q,d=>o.pob(d)*d['ctx_'+k])/w};
 $('vCx').innerHTML=K.map(k=>`<option value="${k}">${esc(L.v[k][0])}</option>`).join('');
 function mapa(){const k=$('vCx').value,[lab,un,ttl,note,uc]=L.v[k],c='ctx_'+k,sc=o.scale(o.D.map(d=>d[c]).filter(ok)),dd=v=>nf(v,v!==0&&Math.abs(v)<10?1:0);
  const A=o.groups.map(g=>({n:g.n,v:agg(o.D.filter(d=>o.grp(d)===g.id),k)})),B=A.filter(g=>g.v!=null).sort((a,b)=>b.v-a.v),z=A.filter(g=>g.v==null).map(g=>g.n),S=B.filter(g=>g.v>0).slice(0,24);
  o.map('mCx',{fill:d=>ok(d[c])?sc(d[c]):null,tip:d=>`${esc(lab)}: <b>${ok(d[c])?dd(d[c])+(un==='%'?P:' '+un):L.nd}</b>`,label:lab});
  $('rCx').innerHTML=o.ramp(sc,x=>dd(x),lab+(un?' ('+un+')':''));
  const few=k.startsWith('conf')&&d3.sum(o.D,d=>d.ctx_conf_m)<1000;
  $('tCx').textContent=few?lab+': '+L.tot.replace('{n}',nf(d3.sum(o.D,d=>d[c]),0)):B.length>1?ttl.replace('{a}',B[0].n).replace('{va}',dd(B[0].v)).replace('{b}',B[1].n).replace('{vb}',dd(B[1].v)):lab;
  $('cCx').innerHTML=`<p class="q"><em>${esc(uc)}</em></p>`+S.map(g=>`<div class="r3"><span>${esc(g.n)}</span><div><div class="bar" style="width:${g.v/S[0].v*100}%;background:var(--accent)"></div></div><b>${dd(g.v)}</b></div>`).join('')+(z.length?`<p class="q" style="color:var(--muted);font-size:13px">${L.sin} ${esc(z.length>12?z.length+' '+L.pp:z.join(', '))}.</p>`:'');
  $('nCx').textContent=note}
 $('vCx').onchange=mapa;
 let so=['int',-1];const PS=o.paises;
 function tabla(){const C=[['n',L.pais],['int',L.int],['deu',L.deu],['ps',L.ps],['el',L.el],['ge',L.ge]],R=[...PS].sort((a,b)=>so[0]==='n'?a.n.localeCompare(b.n,LOC)*so[1]:!ok(a[so[0]])?1:!ok(b[so[0]])?-1:(a[so[0]]-b[so[0]])*so[1]);
  const cell=(p,k)=>`<td>${ok(p[k])?`${nf(p[k],k==='ge'?2:0)}${k==='ge'?'':P} <span style="color:var(--muted);font-size:12px">${p[k+'_y']||''}</span>`:'—'}</td>`;
  $('pCx').innerHTML=`<thead><tr>${C.map(([k,n])=>`<th class="s" tabindex="0" style="cursor:pointer;white-space:normal" data-k="${k}">${esc(n)}${so[0]===k?(so[1]<0?' ↓':' ↑'):''}</th>`).join('')}</tr></thead><tbody>${R.map(p=>`<tr style="cursor:default"><td>${esc(p.n)}</td>${['int','deu','ps','el','ge'].map(k=>cell(p,k)).join('')}</tr>`).join('')}</tbody>`;
  $('pCx').querySelectorAll('th').forEach(t=>{t.onclick=()=>{const k=t.dataset.k;so=[k,so[0]===k?-so[1]:k==='n'?1:-1];tabla()};t.onkeydown=e=>{if(e.key==='Enter')t.click()}});
  const T=PS.filter(p=>ok(p.int)).sort((a,b)=>b.int-a.int);$('hCx').textContent=T.length>2?L.tp.replace('{a}',T[0].n).replace('{va}',nf(T[0].int,0)).replace('{b}',T[1].n).replace('{vb}',nf(T[1].int,0)):L.tp0}
 return()=>{mapa();tabla()}})();
const MODS=['laminas','mapa','ficha','datos','metodo'];const DONE={};
function showMod(m){MODS.forEach(x=>{$('mod-'+x).hidden=x!==m;document.querySelector(`[data-mod="${x}"]`).setAttribute('aria-selected',x===m)});$('subnav').style.display=m==='laminas'?'':'none';
  if(!DONE[m]){DONE[m]=1;if(m==='mapa')dMapa();if(m==='ficha'&&!FSEL)fichaPais();if(m==='datos')dDatos()}}
document.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>showMod(b.dataset.mod));
function all(){CX();d01();d02();d03();d04();d05();d06();d07();d08();d09();d11();
  if(!$('mod-mapa').hidden)dMapa();if(FSEL&&LAUC[FSEL.pais])renderFicha(LAUC[FSEL.pais],FSEL);if(!$('mod-datos').hidden)dDatos()}
$('escala').onchange=()=>{ESC=$('escala').value;try{localStorage.setItem('eur_esc',ESC)}catch(e){}all()};
{const b=$('themeBtn');const set=t=>{document.documentElement.dataset.theme=t;b.textContent=t==='dark'?'Light theme':'Dark theme';for(const k in rcache)delete rcache[k]};
 let t=null;try{t=localStorage.getItem('eur_theme')}catch(e){}if(t)set(t);
 b.onclick=()=>{const n=(document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark'?'light':'dark';set(n);try{localStorage.setItem('eur_theme',n)}catch(e){}all()}}
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(all,250)});
all();
})();
