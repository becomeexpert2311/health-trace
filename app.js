'use strict';
/* ===== Helper ===== */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const toD=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addD=(s,n)=>{const d=toD(s);d.setDate(d.getDate()+n);return iso(d)};
const diff=(a,b)=>Math.round((toD(b)-toD(a))/864e5);
const todayS=()=>iso(new Date());
const nowT=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const fd=s=>{if(!s)return'';const[y,m,d]=s.split('-');return +d+' '+MON[m-1]+(y!==String(new Date().getFullYear())?' '+y.slice(2):'')};
const num=x=>{if(x===''||x==null)return null;if(typeof x==='number')return x;const n=parseFloat(String(x).replace(',','.'));return isNaN(n)?null:n};
const pd=x=>{if(!x)return'';x=String(x).trim();let m=x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return m[1]+'-'+pad(m[2])+'-'+pad(m[3]);m=x.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);return m?m[3]+'-'+pad(m[2])+'-'+pad(m[1]):''};
const r1=x=>Math.round(x*10)/10;
const LS=localStorage;
const jget=(k,d)=>{try{return JSON.parse(LS.getItem(k))||d}catch(e){return d}};

/* ===== State ===== */
let cfg=Object.assign({url:'',token:'',sex:'L',dm:false,ht:false,gout:false},jget('ht_cfg',{}));
let DB={ukur:[],terapi:[],mcu:[]},V='home',per='bulan',cust={a:'',b:''},ck='gd',filt='all',loading=false,err='',offline=false,F={};
const saveCfg=()=>LS.setItem('ht_cfg',JSON.stringify(cfg));

/* ===== API ke Apps Script ===== */
async function api(action,p){
  if(!cfg.url||!cfg.token)throw new Error('URL & kunci belum diisi di Setelan');
  const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);
  try{
    const r=await fetch(cfg.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({},p,{action,token:cfg.token})),signal:c.signal});
    const j=await r.json();
    if(!j.ok)throw new Error(j.error==='unauthorized'?'Kunci (token) salah':j.error);
    return j;
  }catch(e){
    if(e.name==='AbortError')throw new Error('Koneksi lambat, coba lagi');
    if(e instanceof TypeError)throw new Error('Tidak ada koneksi / URL salah');
    throw e;
  }finally{clearTimeout(t)}
}

/* ===== Parameter & batas normal (acuan Indonesia) =====
 Gula: PERKENI 2021 | Tensi: PERHI 2019 | Kolesterol/lipid: PERKI (NCEP ATP III) | Asam urat: acuan lab umum */
const keyOf=j=>{j=String(j||'').toLowerCase();if(/sistol/.test(j))return'sis';if(/diastol/.test(j))return'dia';if(/gula/.test(j))return'gd';if(/asam urat/.test(j))return'au';if(/^kolesterol( total)?$/.test(j))return'kol';return null};
const isFast=k=>!k||/^puasa/i.test(k);
const uaLim=()=>(cfg.sex==='P'||cfg.gout)?6:7;
function st(k,v,kond){
  if(v==null)return 9;
  if(k==='gd'){
    if(isFast(kond)){if(cfg.dm)return(v<70||v>180)?2:(v<80||v>130)?1:0;return v>=126?2:v>=100?1:0}
    return v>=200?2:v>=140?1:0;
  }
  if(k==='sis')return v>=140?2:v>=130?1:0;
  if(k==='dia')return v>=90?2:v>=(cfg.ht?80:85)?1:0;
  if(k==='au')return v<=uaLim()?0:2;
  if(k==='kol')return v>=240?2:v>=200?1:0;
  return 9;
}
function mst(name,v){
  const n=String(name).toLowerCase();
  if(/\bldl\b/.test(n))return v>=160?2:v>=100?1:0;
  if(/\bhdl\b/.test(n))return v<(cfg.sex==='P'?50:40)?2:0;
  if(/trigliserida|\btg\b/.test(n))return v>=200?2:v>=150?1:0;
  if(/hba1c/.test(n))return v>=(cfg.dm?7:6.5)?2:v>=5.7?1:0;
  return 9;
}
const badge=(s,t)=>`<span class="b s${s}">${esc(t)}</span>`;
const SN={gd:'Gula Darah (Puasa)',tensi:'Tensi',au:'Asam Urat',kol:'Kolesterol Total',sis:'Tensi Atas',dia:'Tensi Bawah'};
const refRows=()=>[
 ['Gula puasa',cfg.dm?'80–130 (target terapi, ikuti dokter)':'< 100','100–125 (prediabetes)','≥ 126 (diabetes)'],
 ['Gula sewaktu / 2 jam makan','< 140','140–199','≥ 200'],
 ['Tensi atas (sistolik)','< 130','130–139','≥ 140'],
 ['Tensi bawah (diastolik)',cfg.ht?'< 80':'< 85',cfg.ht?'80–89':'85–89','≥ 90'],
 ['Asam urat','≤ '+uaLim()+'.0','–','> '+uaLim()+'.0'],
 ['Kolesterol total','< 200','200–239','≥ 240'],
 ['LDL','< 100','100–159','≥ 160'],
 ['HDL','≥ '+(cfg.sex==='P'?50:40),'–','< '+(cfg.sex==='P'?50:40)],
 ['Trigliserida','< 150','150–199','≥ 200'],
 ['HbA1c','< 5,7%','5,7–6,4%','≥ '+(cfg.dm?'7%':'6,5%')]];

/* ===== Data ===== */
function build(raw){
  const u=(raw.Pengukuran||[]).map(r=>({sh:'Pengukuran',id:r.ID,app:r._app,d:pd(r.Tanggal),t:String(r.Waktu||''),jenis:String(r.Jenis||''),v:num(r.Nilai),u:r.Satuan||'',kond:String(r.Kondisi||''),cat:String(r.Catatan||''),k:keyOf(r.Jenis)})).filter(x=>x.d&&x.v!=null);
  const m=(raw.MCU_Lainnya||[]).map(r=>({sh:'MCU_Lainnya',id:r.ID,app:r._app,d:pd(r.Tanggal),t:'',jenis:String(r['Jenis Tes']||''),v:num(r.Nilai),u:r.Satuan||'',kond:'',cat:String(r.Catatan||''),k:null})).filter(x=>x.d&&x.v!=null);
  const t=(raw.Terapi||[]).map(r=>({id:r.ID,app:r._app,nama:String(r['Nama Terapi']||''),jenis:String(r.Jenis||''),dosis:String(r['Dosis / Cara']||''),s:pd(r['Tanggal Mulai']),e:pd(r['Tanggal Selesai']),cat:String(r.Catatan||'')})).filter(x=>x.nama&&x.s);
  const cmp=(a,b)=>(a.d+a.t)<(b.d+b.t)?-1:1;
  u.sort(cmp);m.sort(cmp);t.sort((a,b)=>a.s<b.s?-1:1);
  return{ukur:u,mcu:m,terapi:t};
}
async function load(){
  loading=true;err='';if(V!=='sett')render();
  try{const r=await api('read');LS.setItem('ht_cache',JSON.stringify(r.data));DB=build(r.data);offline=false}
  catch(e){const c=jget('ht_cache',null);if(c){DB=build(c);offline=true;toast('Offline: menampilkan data terakhir')}else err=e.message}
  loading=false;if(V!=='sett')render();
}
const has=()=>DB.ukur.length||DB.mcu.length||DB.terapi.length;
const ser=(k,a='0000-00-00',b='9999-99-99')=>DB.ukur.filter(x=>x.k===k&&x.d>=a&&x.d<=b&&(k!=='gd'||isFast(x.kond)));
const avg=a=>a.length?a.reduce((s,x)=>s+x.v,0)/a.length:null;
function range(){
  const t=new Date();t.setHours(0,0,0,0);let a,b=iso(t);
  if(per==='hari')a=b;
  else if(per==='minggu'){const d=new Date(t);d.setDate(d.getDate()-((d.getDay()+6)%7));a=iso(d)}
  else if(per==='bulan')a=iso(new Date(t.getFullYear(),t.getMonth(),1));
  else{a=cust.a||b;b=cust.b||b;if(a>b)[a,b]=[b,a]}
  let pa,pb;
  if(per==='bulan'){pa=iso(new Date(t.getFullYear(),t.getMonth()-1,1));pb=iso(new Date(t.getFullYear(),t.getMonth(),0))}
  else{const n=diff(a,b)+1;pb=addD(a,-1);pa=addD(a,-n)}
  return{a,b,pa,pb};
}

/* ===== Tampilan ===== */
function render(){
  const m=$('#v');
  m.innerHTML=V==='home'?home():V==='hist'?hist():V==='ther'?ther():sett();
  $$('#nav [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===V));
  window.scrollTo(0,0);
}
const head=(t)=>`<div class="hd"><div><h1>${t||'Health Trace'}</h1><div class="mu">${offline?'⚠️ Offline · data terakhir':loading?'Memuat…':'Terhubung ke Google Sheets'}</div></div><button class="ib" data-a="refresh" aria-label="Muat ulang">⟳</button></div>`;
const skel='<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
const emptyC=(e,t,b,a)=>`<div class="card emp"><div class="e">${e}</div><p>${t}</p>${b?`<button class="btn" data-a="${a}">${b}</button>`:''}</div>`;
const setupC=()=>emptyC('🔗','Hubungkan aplikasi ke Google Sheets dulu.<br><span class="mu">Isi URL Apps Script & kunci di Setelan.</span>','Buka Setelan','toSett');
function gate(){if(!cfg.url||!cfg.token)return setupC();if(loading&&!has())return skel;if(err&&!has())return `<div class="card emp"><div class="e">⚠️</div><p>${esc(err)}</p><button class="btn" data-a="refresh">Coba lagi</button></div>`;return''}

function home(){
  let h=head();const g=gate();if(g)return h+g;
  if(!has())return h+emptyC('🩺','Belum ada data. Catat tes pertama kamu — cuma beberapa detik.','+ Tambah data','add');
  const r=range();
  h+=`<div class="chips">${[['hari','Hari ini'],['minggu','Minggu ini'],['bulan','Bulan ini'],['cust','Custom']].map(x=>`<button class="chip ${per===x[0]?'on':''}" data-a="per" data-p="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  if(per==='cust')h+=`<div class="cust"><input type="date" data-c="a" value="${cust.a||r.a}"><input type="date" data-c="b" value="${cust.b||r.b}"></div>`;
  h+=`<div class="mu" style="margin:-4px 0 10px">${fd(r.a)}${r.a!==r.b?' – '+fd(r.b):''}</div>`;
  h+='<div class="grid">'+['gd','tensi','au','kol'].map(k=>card(k,r)).join('')+'</div>';
  return h+chartSec(r)+insights(r)+mcuSec();
}
const dl=(c,p)=>{if(c==null||p==null||p===0)return'<span class="mu">belum ada pembanding</span>';const pc=(c-p)/p*100;if(Math.abs(pc)<2)return'<span class="mu">≈ stabil vs periode lalu</span>';return`<span class="${pc<0?'dn':'up'}">${pc<0?'▼':'▲'} ${Math.abs(pc).toFixed(0)}%</span> <span class="mu">vs periode lalu</span>`};
function card(k,r){
  const keys=k==='tensi'?['sis','dia']:[k],unit=k==='tensi'?'mmHg':'mg/dL';
  const cur=keys.map(x=>ser(x,r.a,r.b)),prv=keys.map(x=>ser(x,r.pa,r.pb));
  const l0=ser(keys[0]).slice(-1)[0];
  let big='<span class="mu">–</span>',when='';
  if(l0){
    if(k==='tensi'){
      const ds=ser('dia'),l1=ds.filter(x=>x.d===l0.d&&x.t===l0.t)[0]||ds.filter(x=>x.d===l0.d).slice(-1)[0];
      const s=Math.max(st('sis',l0.v),l1?st('dia',l1.v):0);
      big=badge(s,l0.v+'/'+(l1?l1.v:'–'));
    }else big=badge(st(k,l0.v,l0.kond),l0.v);
    when='terakhir · '+fd(l0.d);
  }
  const a0=avg(cur[0]),a1=keys[1]?avg(cur[1]):null,p0=avg(prv[0]);
  let o='';
  if(k==='gd'){const x=DB.ukur.filter(y=>y.k==='gd'&&!isFast(y.kond)&&y.d>=r.a&&y.d<=r.b);if(x.length)o=`<div class="sub mu">Sewaktu/2 jam makan: ${r1(avg(x))} (${x.length}×)</div>`}
  return `<div class="card"><div class="ct">${SN[k]} · ${unit}</div><div class="big">${big}<small>${when}</small></div>
  <div class="sub">Rata-rata: <b>${a0==null?'–':r1(a0)+(a1!=null?'/'+r1(a1):'')}</b> <span class="mu">(${cur[0].length}×)</span></div>
  <div class="sub">${dl(a0,p0)}</div>${o}</div>`;
}
const TC=['#8b5cf6','#f59e0b','#ec4899','#06b6d4'];
function chartSec(r){
  return `<div class="card"><h2>Grafik</h2><div class="chips">${['gd','tensi','au','kol'].map(k=>`<button class="chip ${ck===k?'on':''}" data-a="ck" data-k="${k}">${k==='gd'?'Gula':k==='tensi'?'Tensi':k==='au'?'Asam Urat':'Kolesterol'}</button>`).join('')}</div><div class="sc">${chart(ck,r)}</div></div>`;
}
function chart(k,r){
  const lines=k==='tensi'?[{n:'Atas',k:'sis',c:'#3b82f6'},{n:'Bawah',k:'dia',c:'#06b6d4'}]:[{n:SN[k],k:k,c:'#0ea5a4'}];
  lines.forEach(l=>l.p=ser(l.k,r.a,r.b));
  const pts=lines.flatMap(l=>l.p);
  if(!pts.length)return'<div class="emp mu">Belum ada data di periode ini.</div>';
  let a=r.a,b=r.b;if(a===b){a=addD(a,-1);b=addD(b,1)}
  const W=640,H=240,L=38,R=10,T=12,B=26,span=Math.max(1,diff(a,b));
  const tf=t=>/^\d/.test(t)?(+t.slice(0,2)+(+t.slice(3,5))/60)/24:0;
  const X=(d,t)=>L+((diff(a,d)+tf(t||''))/span)*(W-L-R);
  const band=k==='gd'?(cfg.dm?[80,130]:[70,99]):k==='au'?[0,uaLim()]:k==='kol'?[0,199]:null;
  const vs=pts.map(p=>p.v).concat(band?band:[]);
  let lo=Math.min(...vs),hi=Math.max(...vs);const pd_=(hi-lo)*.15||5;lo-=pd_;hi+=pd_;
  const Y=v=>T+(hi-v)/(hi-lo)*(H-T-B);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:460px" role="img" aria-label="Grafik ${SN[k]}">`;
  for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4;s+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e5ecf2"/><text x="2" y="${Y(v)+4}">${Math.round(v)}</text>`}
  if(band){const y1=Y(Math.min(hi,band[1])),y2=Y(Math.max(lo,band[0]));s+=`<rect x="${L}" width="${W-L-R}" y="${y1}" height="${Math.max(0,y2-y1)}" fill="#22c55e" opacity=".10"/>`}
  const used=[];
  DB.terapi.forEach((t,i)=>{
    const e=t.e||todayS(),s1=t.s<a?a:t.s,e1=e>b?b:e;if(s1>b||e1<a)return;
    const x1=X(s1),x2=Math.max(X(e1),x1+3),c=TC[i%TC.length];used.push([t.nama,c]);
    s+=`<rect x="${x1}" width="${x2-x1}" y="${T}" height="${H-T-B}" fill="${c}" opacity=".13"/><line x1="${x1}" x2="${x1}" y1="${T}" y2="${H-B}" stroke="${c}" stroke-dasharray="3 3"/>`;
  });
  lines.forEach(l=>{
    s+=`<polyline fill="none" stroke="${l.c}" stroke-width="2.4" stroke-linejoin="round" points="${l.p.map(p=>X(p.d,p.t)+','+Y(p.v)).join(' ')}"/>`;
    l.p.forEach(p=>{const c=['#16a34a','#d97706','#dc2626','#94a3b8'][Math.min(st(l.k,p.v,p.kond),3)];s+=`<circle cx="${X(p.d,p.t)}" cy="${Y(p.v)}" r="4.5" fill="${c}" stroke="#fff" stroke-width="1.5"><title>${fd(p.d)} ${p.t}: ${p.v}</title></circle>`});
  });
  s+=`<text x="${L}" y="${H-6}">${fd(a)}</text><text x="${W-R}" y="${H-6}" text-anchor="end">${fd(b)}</text></svg>`;
  let lg='<div class="leg">'+lines.map(l=>`<span><i style="background:${l.c}"></i>${l.n}</span>`).join('')+(band?'<span><i style="background:#22c55e;opacity:.4"></i>Zona normal</span>':'')+used.map(u=>`<span><i style="background:${u[1]};opacity:.5"></i>Terapi: ${esc(u[0])}</span>`).join('')+'</div>';
  return s+lg;
}
function insights(r){
  const L=[];
  [['gd','gula darah puasa'],['sis','tensi atas'],['dia','tensi bawah'],['au','asam urat'],['kol','kolesterol total']].forEach(x=>{
    const c=avg(ser(x[0],r.a,r.b)),p=avg(ser(x[0],r.pa,r.pb));if(c==null||p==null||p===0)return;
    const pc=(c-p)/p*100;
    L.push(`Rata-rata ${x[1]} <b>${r1(c)}</b> ${Math.abs(pc)<2?'<span class="mu">relatif stabil</span>':`<span class="${pc<0?'dn':'up'}">${pc<0?'turun':'naik'} ${Math.abs(pc).toFixed(0)}%</span>`} dibanding periode sebelumnya (${r1(p)}).`);
  });
  DB.terapi.filter(t=>t.s<=r.b&&(!t.e||t.e>=r.a)).slice(0,3).forEach(t=>{
    const k=ck==='tensi'?'sis':ck,e=eff(t,k);
    if(e.b!=null&&e.d!=null)L.push(`Terapi <b>${esc(t.nama)}</b>: rata-rata ${SN[k].toLowerCase()} ${r1(e.b)} → ${r1(e.d)} ${verdict(e)}`);
  });
  return `<div class="card"><h2>Insight</h2>${L.length?'<ul class="ins">'+L.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<div class="mu">Insight muncul setelah ada data di periode ini dan periode sebelumnya.</div>'}<div class="mu" style="margin-top:8px">Bukan diagnosis medis. Diskusikan dengan dokter.</div></div>`;
}
function eff(t,k){
  const bf=ser(k,addD(t.s,-30),addD(t.s,-1)),du=ser(k,t.s,t.e||todayS());
  return{b:avg(bf),d:avg(du),nb:bf.length,nd:du.length};
}
function verdict(e){
  if(e.b==null||e.d==null)return'<span class="mu">data belum cukup</span>';
  if(e.nb<2||e.nd<2)return'<span class="mu">data masih sedikit</span>';
  const p=(e.d-e.b)/e.b;
  return Math.abs(p)<.05?'<span class="mu">cenderung stabil</span>':p<0?'<span class="dn">⬇ membaik</span>':'<span class="up">⬆ memburuk</span>';
}
function mcuSec(){
  const g={};
  DB.mcu.concat(DB.ukur.filter(x=>!x.k)).forEach(x=>{(g[x.jenis.toLowerCase()]=g[x.jenis.toLowerCase()]||[]).push(x)});
  const ks=Object.keys(g);if(!ks.length)return'';
  return `<div class="card"><h2>MCU & hasil lainnya</h2>`+ks.map(k=>{
    const a=g[k],l=a[a.length-1],p=a.length>1?a[a.length-2]:null,s=mst(l.jenis,l.v);
    return `<div class="li"><div class="m"><b>${esc(l.jenis)}</b><span>${fd(l.d)}${p?' · sebelumnya '+p.v:''}</span></div>${badge(s,l.v+' '+l.u)}</div>`;
  }).join('')+'</div>';
}

/* Riwayat */
function hist(){
  let h=head('Riwayat');const g=gate();if(g)return h+g;
  const fl=[['all','Semua'],['gd','Gula'],['tensi','Tensi'],['au','Asam Urat'],['kol','Kolesterol'],['lain','Lainnya']];
  h+=`<div class="chips">${fl.map(x=>`<button class="chip ${filt===x[0]?'on':''}" data-a="filt" data-f="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  let a=DB.ukur.concat(DB.mcu).sort((x,y)=>(y.d+y.t)<(x.d+x.t)?-1:1);
  a=a.filter(x=>filt==='all'||(filt==='tensi'?(x.k==='sis'||x.k==='dia'):filt==='lain'?!x.k:x.k===filt));
  if(!a.length)return h+emptyC('📭','Belum ada data untuk filter ini.','+ Tambah data','add');
  return h+'<div class="card">'+a.slice(0,150).map(x=>{
    const s=x.k?st(x.k,x.v,x.kond):mst(x.jenis,x.v);
    return `<div class="li">${badge(s,x.v)}<div class="m"><b>${esc(x.jenis)} <small class="mu">${esc(x.u)}</small></b><span>${fd(x.d)} ${esc(x.t)} ${esc(x.kond)} ${esc(x.cat)}</span></div>${x.app?`<button class="x" data-a="edit" data-sh="${x.sh}" data-id="${esc(x.id)}">✏️</button><button class="x" data-a="del" data-sh="${x.sh}" data-id="${esc(x.id)}">🗑️</button>`:'<span class="mu" title="Data lama di sheet, hanya bisa diubah langsung di Google Sheets">🔒</span>'}</div>`;
  }).join('')+(a.length>150?'<div class="mu emp">Menampilkan 150 terbaru</div>':'')+'</div>';
}

/* Terapi */
function ther(){
  let h=head('Terapi');const g=gate();if(g)return h+g;
  h+=`<button class="btn" style="margin:0 0 12px" data-a="addT">+ Tambah terapi / obat</button>`;
  if(!DB.terapi.length)return h+emptyC('💊','Belum ada terapi tercatat. Tambahkan obat/terapi untuk melihat efeknya di grafik & analisis.');
  const rows=[['gd','Gula puasa'],['sis','Tensi atas'],['dia','Tensi bawah'],['au','Asam urat'],['kol','Kolesterol']];
  return h+DB.terapi.slice().reverse().map(t=>{
    const i=DB.terapi.indexOf(t);
    return `<div class="card"><div class="li" style="border:0;padding-top:0"><div class="m"><b>${esc(t.nama)}</b><span>${esc(t.jenis)} ${esc(t.dosis)} · ${fd(t.s)} → ${t.e?fd(t.e):'sekarang'}</span></div>${t.app?`<button class="x" data-a="editT" data-id="${esc(t.id)}">✏️</button><button class="x" data-a="delT" data-id="${esc(t.id)}">🗑️</button>`:'<span class="mu">🔒</span>'}</div>
    <div class="sc"><table><tr><th>Parameter</th><th>30 hr sebelum</th><th>Selama terapi</th><th>Hasil</th></tr>${rows.map(x=>{const e=eff(t,x[0]);return `<tr><td>${x[1]}</td><td>${e.b==null?'–':r1(e.b)} <span class="mu">(${e.nb}×)</span></td><td>${e.d==null?'–':r1(e.d)} <span class="mu">(${e.nd}×)</span></td><td>${verdict(e)}</td></tr>`}).join('')}</table></div></div>`;
  }).join('')+'<div class="mu">Perbandingan ini menunjukkan korelasi, bukan bukti sebab-akibat. Pola makan, olahraga, dan obat lain ikut berpengaruh. Diskusikan dengan dokter.</div>';
}

/* Setelan */
function sett(){
  const tg=(k,t)=>`<label class="tg" style="margin:0"><span>${t}</span><input type="checkbox" data-s="${k}" ${cfg[k]?'checked':''}></label>`;
  return head('Setelan')+`<div class="card"><h2>Koneksi Google Sheets</h2>
  <label>URL Apps Script (berakhiran /exec)</label><input data-s="url" value="${esc(cfg.url)}" placeholder="https://script.google.com/macros/s/.../exec" autocapitalize="off" autocorrect="off">
  <label>Kunci rahasia (TOKEN)</label><input data-s="token" type="password" value="${esc(cfg.token)}" autocomplete="off">
  <button class="btn sec" data-a="test">Tes koneksi</button><div class="err" id="te" style="color:var(--mu)"></div></div>
  <div class="card"><h2>Profil (memengaruhi warna batas normal)</h2>
  <label>Jenis kelamin</label><select data-s="sex"><option value="L" ${cfg.sex==='L'?'selected':''}>Laki-laki</option><option value="P" ${cfg.sex==='P'?'selected':''}>Perempuan</option></select>
  ${tg('dm','Sudah didiagnosis diabetes')}${tg('ht','Sudah didiagnosis hipertensi')}${tg('gout','Punya gout / asam urat tinggi (target < 6)')}</div>
  <div class="card"><h2>Batas nilai &amp; warna</h2><div class="sc"><table><tr><th>Nilai</th><th><span class="b s0">Hijau</span></th><th><span class="b s1">Kuning</span></th><th><span class="b s2">Merah</span></th></tr>${refRows().map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</table></div>
  <p class="mu">Acuan: gula darah PERKENI 2021; tensi PERHI 2019 (hipertensi ≥ 140/90); kolesterol/LDL/HDL/trigliserida PERKI (NCEP ATP III); asam urat memakai batas lab umum (pria 7,0 / perempuan 6,0; gout &lt; 6). Untuk penderita diabetes, rentang kuning/merah adalah perkiraan aplikasi. Warna hanya panduan — target dari dokter yang utama.</p></div>
  <div class="card"><h2>Keamanan</h2><p class="mu">Kunci tersimpan hanya di HP ini. Pasang kunci layar HP. Jika kunci bocor, ganti TOKEN di Code.gs lalu deploy ulang.</p><button class="btn sec" data-a="clr">Hapus cache & kunci di perangkat ini</button></div>`;
}

/* ===== Form tambah/ubah ===== */
const KIND={gd:{t:'Gula Darah',c:['Puasa','Sewaktu','2 Jam Setelah Makan'],j:'Gula Darah',u:'mg/dL'},tensi:{t:'Tensi',c:['Pagi','Siang','Malam']},au:{t:'Asam Urat',c:['Pagi','Siang','Malam'],j:'Asam Urat',u:'mg/dL'},kol:{t:'Kolesterol',c:['Puasa','Tidak Puasa'],j:'Kolesterol Total',u:'mg/dL'},lain:{t:'Lainnya (MCU)',c:[]}};
const LIM={gd:[20,600],sis:[50,260],dia:[30,160],au:[1,20],kol:[50,500]};
function openSheet(h){const o=$('#ov');$('#sh').innerHTML=h;o.classList.remove('hid');requestAnimationFrame(()=>o.classList.add('show'))}
function closeSheet(){const o=$('#ov');o.classList.remove('show');setTimeout(()=>o.classList.add('hid'),200)}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),2300)}
const defCond=k=>{const h=new Date().getHours();return k==='gd'?'Puasa':k==='kol'?'Puasa':h<11?'Pagi':h<17?'Siang':'Malam'};
function openUkur(rec){
  const k=rec?(rec.k==='sis'||rec.k==='dia'?'tensi':rec.k||'lain'):(LS.getItem('ht_kind')||'gd');
  F={edit:rec||null,kind:k,d:rec?rec.d:todayS(),t:rec&&rec.t?rec.t:nowT(),kond:rec?rec.kond:defCond(k),cat:rec?rec.cat:'',v1:rec?rec.v:'',v2:'',nm:rec?rec.jenis:'',un:rec?rec.u:'mg/dL'};
  drawForm();
}
function syncF(){const g=id=>{const e=$('#'+id);return e?e.value:null};['d','t','cat','v1','v2','nm','un'].forEach(k=>{const v=g('f_'+k);if(v!==null)F[k]=v})}
function drawForm(){
  const f=F,k=f.kind,K=KIND[k],ed=f.edit;
  let h=`<div class="sh-h"><b>${ed?'Ubah data':'Tambah data'}</b><button class="x" data-a="close">✕</button></div>`;
  if(!ed)h+=`<div class="chips">${Object.keys(KIND).map(x=>`<button class="chip ${x===k?'on':''}" data-a="kind" data-k="${x}">${KIND[x].t}</button>`).join('')}</div>`;
  else h+=`<div class="mu">${esc(ed.jenis)}</div>`;
  if(k==='tensi'&&!ed)h+=`<div class="two"><div><label>Atas (sistolik)</label><input id="f_v1" type="text" inputmode="decimal" data-n="1" autocomplete="off" value="${esc(f.v1)}" placeholder="120"></div><div><label>Bawah (diastolik)</label><input id="f_v2" type="text" inputmode="decimal" data-n="1" autocomplete="off" value="${esc(f.v2)}" placeholder="80"></div></div>`;
  else if(k==='lain'&&!ed)h+=`<label>Nama tes</label><input id="f_nm" list="nl" value="${esc(f.nm)}" placeholder="mis. LDL, HbA1c"><datalist id="nl">${[...new Set(DB.mcu.map(x=>x.jenis).concat(['LDL','HDL','Trigliserida','HbA1c','Ureum','Kreatinin']))].map(x=>`<option value="${esc(x)}">`).join('')}</datalist><div class="two"><div><label>Nilai</label><input id="f_v1" type="text" inputmode="decimal" data-n="1" autocomplete="off" value="${esc(f.v1)}"></div><div><label>Satuan</label><input id="f_un" value="${esc(f.un)}"></div></div>`;
  else h+=`<label>Nilai${ed?' ('+esc(ed.u)+')':K&&K.u?' ('+K.u+')':''}</label><input id="f_v1" type="text" inputmode="decimal" data-n="1" autocomplete="off" value="${esc(f.v1)}" placeholder="0">`;
  const cs=ed?(ed.sh==='Pengukuran'&&(KIND[k]||{}).c||[]):K.c;
  if(cs&&cs.length)h+=`<label>Kondisi</label><div class="chips">${cs.map(c=>`<button class="chip ${f.kond===c?'on':''}" data-a="cond" data-c="${esc(c)}">${c}</button>`).join('')}</div>`;
  const noT=ed&&ed.sh==='MCU_Lainnya'||k==='lain';
  h+=`<div class="two"><div><label>Tanggal</label><input id="f_d" type="date" value="${f.d}"></div>${noT?'':`<div><label>Jam</label><input id="f_t" type="time" value="${esc(f.t)}"></div>`}</div><label>Catatan (opsional)</label><input id="f_cat" value="${esc(f.cat)}" placeholder="mis. habis olahraga"><div class="err" id="ferr"></div><button class="btn" id="sv" data-a="save">Simpan</button>`;
  openSheet(h);
  setTimeout(()=>{const e=$('#f_v1')||$('#f_nm');if(e&&!ed&&!f.v1)e.focus()},260);
}
async function save(){
  syncF();const f=F,ed=f.edit;let k=f.kind,sheet=ed?ed.sh:(k==='lain'?'MCU_Lainnya':'Pengukuran'),rows=[],e='';
  const v1=num(f.v1),v2=num(f.v2);
  if(!f.d)e='Isi tanggal.';
  else if(f.d>todayS())e='Tanggal tidak boleh di masa depan.';
  else if(v1==null)e='Isi nilainya (angka).';
  const chk=(key,v)=>{const L=LIM[key];if(L&&(v<L[0]||v>L[1]))return'Nilai di luar batas wajar ('+L[0]+'–'+L[1]+'). Periksa lagi.';return''};
  if(!e){
    if(ed){
      const key=ed.k;e=chk(key,v1);
      const row=sheet==='Pengukuran'?{Tanggal:f.d,Waktu:f.t||'',Nilai:v1,Kondisi:f.kond||'',Catatan:f.cat}:{Tanggal:f.d,Nilai:v1,Catatan:f.cat};
      rows=[row];
    }else if(k==='tensi'){
      if(v2==null)e='Isi tensi bawah.';else{e=chk('sis',v1)||chk('dia',v2);if(!e&&v1<=v2)e='Tensi atas harus lebih besar dari bawah.'}
      const b={Tanggal:f.d,Waktu:f.t,Satuan:'mmHg',Kondisi:f.kond,Catatan:f.cat};
      rows=[Object.assign({Jenis:'Tensi Sistolik',Nilai:v1},b),Object.assign({Jenis:'Tensi Diastolik',Nilai:v2},b)];
    }else if(k==='lain'){
      if(!String(f.nm).trim())e='Isi nama tes.';
      rows=[{Tanggal:f.d,'Jenis Tes':String(f.nm).trim(),Nilai:v1,Satuan:f.un||'',Catatan:f.cat}];
    }else{
      e=chk(k,v1);rows=[{Tanggal:f.d,Waktu:f.t,Jenis:KIND[k].j,Nilai:v1,Satuan:KIND[k].u,Kondisi:f.kond,Catatan:f.cat}];
    }
  }
  if(e){$('#ferr').textContent=e;return}
  const btn=$('#sv');btn.disabled=true;btn.textContent='Menyimpan…';
  try{
    if(ed)await api('update',{sheet,id:ed.id,row:rows[0]});else await api('add',{sheet,rows});
    if(!ed)LS.setItem('ht_kind',k);
    closeSheet();toast('Tersimpan ✓');await load();
  }catch(x){$('#ferr').textContent=x.message;btn.disabled=false;btn.textContent='Simpan'}
}
function openTer(rec){
  F={tedit:rec||null,n:rec?rec.nama:'',j:rec?rec.jenis:'Obat',ds:rec?rec.dosis:'',s:rec?rec.s:todayS(),e:rec?rec.e:'',c:rec?rec.cat:''};
  const J=['Obat','Herbal / Suplemen','Terapi lain','Diet / Gaya hidup'];
  openSheet(`<div class="sh-h"><b>${rec?'Ubah terapi':'Tambah terapi'}</b><button class="x" data-a="close">✕</button></div>
  <label>Nama terapi / obat</label><input id="t_n" value="${esc(F.n)}" placeholder="mis. Metformin, jus mengkudu">
  <label>Jenis</label><div class="chips">${J.map(x=>`<button class="chip ${F.j===x?'on':''}" data-a="tj" data-j="${x}">${x}</button>`).join('')}</div>
  <label>Dosis / cara</label><input id="t_d" value="${esc(F.ds)}" placeholder="mis. 1×500 mg pagi">
  <div class="two"><div><label>Mulai</label><input id="t_s" type="date" value="${F.s}"></div><div><label>Selesai (kosong = masih)</label><input id="t_e" type="date" value="${F.e}"></div></div>
  <label>Catatan</label><input id="t_c" value="${esc(F.c)}"><div class="err" id="ferr"></div><button class="btn" id="sv" data-a="saveT">Simpan</button>`);
}
async function saveT(){
  const n=$('#t_n').value.trim(),s=$('#t_s').value,e=$('#t_e').value;let m='';
  if(!n)m='Isi nama terapi.';else if(!s)m='Isi tanggal mulai.';else if(e&&e<s)m='Tanggal selesai harus setelah mulai.';
  if(m){$('#ferr').textContent=m;return}
  const row={'Nama Terapi':n,Jenis:F.j,'Dosis / Cara':$('#t_d').value,'Tanggal Mulai':s,'Tanggal Selesai':e,Catatan:$('#t_c').value};
  const btn=$('#sv');btn.disabled=true;btn.textContent='Menyimpan…';
  try{if(F.tedit)await api('update',{sheet:'Terapi',id:F.tedit.id,row});else await api('add',{sheet:'Terapi',rows:[row]});closeSheet();toast('Tersimpan ✓');await load()}
  catch(x){$('#ferr').textContent=x.message;btn.disabled=false;btn.textContent='Simpan'}
}
function confirmDel(sheet,id){
  F={ds:sheet,di:id};
  openSheet(`<div class="sh-h"><b>Hapus data ini?</b></div><p class="mu">Baris ini akan dihapus dari Google Sheets dan tidak bisa dikembalikan dari aplikasi.</p><div class="err" id="ferr"></div><button class="btn del" id="sv" data-a="doDel">Ya, hapus</button><button class="btn sec" data-a="close">Batal</button>`);
}

/* ===== Aksi ===== */
const act={
  nav:d=>{V=d.v;render()},
  toSett:()=>{V='sett';render()},
  refresh:()=>load(),
  per:d=>{per=d.p;render()},
  ck:d=>{ck=d.k;render()},
  filt:d=>{filt=d.f;render()},
  add:()=>{if(!cfg.url||!cfg.token){V='sett';render();toast('Isi koneksi dulu');return}openUkur()},
  addT:()=>openTer(),
  kind:d=>{syncF();F.kind=d.k;F.kond=defCond(d.k);drawForm()},
  cond:d=>{syncF();F.kond=d.c;drawForm()},
  tj:d=>{F.j=d.j;$$('#sh [data-a="tj"]').forEach(c=>c.classList.toggle('on',c.dataset.j===d.j))},
  close:closeSheet,
  save:save,saveT:saveT,
  edit:d=>{const r=DB.ukur.concat(DB.mcu).find(x=>x.sh===d.sh&&String(x.id)===d.id);if(r)openUkur(r)},
  editT:d=>{const r=DB.terapi.find(x=>String(x.id)===d.id);if(r)openTer(r)},
  del:d=>confirmDel(d.sh,d.id),
  delT:d=>confirmDel('Terapi',d.id),
  doDel:async()=>{const b=$('#sv');b.disabled=true;b.textContent='Menghapus…';try{await api('delete',{sheet:F.ds,id:F.di});closeSheet();toast('Terhapus');await load()}catch(x){$('#ferr').textContent=x.message;b.disabled=false;b.textContent='Ya, hapus'}},
  test:async()=>{const e=$('#te');e.textContent='Menghubungkan…';try{const r=await api('read');LS.setItem('ht_cache',JSON.stringify(r.data));DB=build(r.data);const n=Object.keys(r.data).map(k=>k+': '+r.data[k].length).join(' · ');e.style.color='var(--g)';e.textContent='✓ Terhubung. '+n}catch(x){e.style.color='var(--r)';e.textContent='✗ '+x.message}},
  clr:()=>{if(confirm('Hapus URL, kunci, dan cache dari perangkat ini?')){['ht_cfg','ht_cache','ht_kind'].forEach(k=>LS.removeItem(k));location.reload()}}
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(t&&act[t.dataset.a])act[t.dataset.a](t.dataset,t)});
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeSheet()});
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.n)e.target.value=e.target.value.replace(/[^0-9.,]/g,'')});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.c){cust[t.dataset.c]=t.value;render()}
  else if(t.dataset.s){const k=t.dataset.s;cfg[k]=t.type==='checkbox'?t.checked:t.value.trim();saveCfg();if(['sex','dm','ht','gout'].includes(k))render();}
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(cfg.url&&cfg.token){try{DB=build(jget('ht_cache',{}))}catch(e){}}
render();
if(cfg.url&&cfg.token)load();
