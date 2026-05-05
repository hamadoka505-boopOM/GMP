// app.js
const BASE_URL = 'https://api.apify.com/v2';
let allData = [], filteredData = [], currentPage = 1, PAGE_SIZE = 50;
let sortCol = null, sortDir = 1, currentActor = '', startTime = null;

const ACTORS = {
  'apify/contact-info-scraper': {
    label:'Contact Info Scraper', icon:'📧',
    desc:'سحب إيميلات وأرقام من مواقع الشركات',
    fields:[
      {id:'startUrls',label:'🔗 روابط المواقع',type:'textarea',placeholder:'https://company.com\nhttps://another.com',required:true,full:true},
      {id:'maxDepth',label:'🔄 عمق السحب',type:'number',value:'2',placeholder:'2'},
      {id:'maxPages',label:'📄 عدد الصفحات',type:'number',value:'10',placeholder:'10'},
    ],
    input:(f)=>({
      startUrls:f.startUrls.split('\n').filter(Boolean).map(u=>({url:u.trim()})),
      maxCrawlingDepth:parseInt(f.maxDepth)||2,
      maxPagesPerCrawl:parseInt(f.maxPages)||10,
    }),
    columns:['url','emails','phones','linkedInUrls','twitterUrls'],
    colLabels:['الموقع','الإيميلات','الأرقام','LinkedIn','Twitter'],
  },
  'compass/crawler-google-places': {
    label:'Google Maps Scraper', icon:'🗺️',
    desc:'ابحث عن أماكن وأعمال تجارية',
    fields:[
      {id:'searchQuery',label:'🔍 كلمة البحث',type:'text',placeholder:'مطاعم، محلات...',required:true},
      {id:'location',label:'📍 المدينة',type:'text',placeholder:'القاهرة، دبي...',required:true},
      {id:'maxItems',label:'📊 عدد النتائج',type:'number',value:'20',placeholder:'20'},
      {id:'language',label:'🌐 اللغة',type:'select',options:[['ar','العربية'],['en','الإنجليزية']]},
    ],
    input:(f)=>({
      searchStringsArray:[`${f.searchQuery} ${f.location}`],
      maxCrawledPlacesPerSearch:parseInt(f.maxItems)||20,
      language:f.language||'ar',
      includeOpeningHours:true,includeReviews:false,
    }),
    columns:['title','totalScore','reviewsCount','categoryName','address','city','phone','website','url'],
    colLabels:['الاسم','التقييم','التقييمات','الفئة','العنوان','المدينة','الهاتف','الموقع','الرابط'],
  },
  'silentflow/linkedin-profiles-companies-scraper-ppr': {
    label:'LinkedIn Profile Scraper', icon:'💼',
    desc:'ابحث عن بروفايلات وشركات LinkedIn',
    actorId:'apify/google-search-scraper',
    fields:[
      {id:'action',label:'🎯 نوع النتائج',type:'select',options:[['get-profiles','Profiles - أشخاص'],['get-companies','Companies - شركات']]},
      {id:'searchMode',label:'🔎 طريقة البحث',type:'select',options:[['keyword','كلمات بحث'],['name','اسم شخص/شركة']]},
      {id:'keywords',label:'🔍 الكلمات أو الشركات',type:'textarea',
        placeholder:'CEO fintech\npurchasing manager\nmarketing agency',
        required:true,full:true},
      {id:'location',label:'📍 المكان',type:'text',placeholder:'Egypt, Cairo, Dubai'},
      {id:'limit',label:'📊 عدد النتائج لكل بحث',type:'number',value:'10',placeholder:'10'},
    ],
    input:(f)=>{
      const keywords=f.keywords.split('\n').map(u=>u.trim()).filter(Boolean);
      const location=(f.location||'').trim();
      const site=f.action==='get-companies'?'site:linkedin.com/company':'site:linkedin.com/in';
      const queries=keywords.map(q=>`${site} ${q}${location?' '+location:''}`);
      const limit=Math.min(Math.max(parseInt(f.limit)||10,1),100);
      return {
        queries:queries.join('\n'),
        maxPagesPerQuery:Math.max(1,Math.ceil(limit/10)),
        resultsPerPage:10,
        countryCode:'eg',
      };
    },
    transformResults:(items)=>items.flatMap(item=>{
      const query=item.searchQuery?.term||item.searchQuery||'';
      return (item.organicResults||[]).map(r=>({
        query,
        title:r.title||'',
        url:r.url||'',
        description:r.description||'',
        position:r.position||r.rank||'',
      }));
    }),
    columns:['query','title','url','description','position'],
    colLabels:['البحث','الاسم/الشركة','رابط LinkedIn','الوصف','الترتيب'],
  },
  'apify/google-search-scraper': {
    label:'Google Search', icon:'🔍', desc:'نتائج Google Search',
    fields:[
      {id:'queries',label:'🔍 كلمة البحث',type:'text',placeholder:'best companies in Cairo',required:true},
      {id:'maxPagesPerQuery',label:'📄 عدد الصفحات',type:'number',value:'3',placeholder:'3'},
      {id:'countryCode',label:'🌍 كود الدولة',type:'text',value:'eg',placeholder:'eg'},
    ],
    input:(f)=>({queries:f.queries,maxPagesPerQuery:parseInt(f.maxPagesPerQuery)||3,resultsPerPage:10,countryCode:f.countryCode||'eg'}),
    columns:['searchQuery','title','url','description','rank'],
    colLabels:['البحث','العنوان','الرابط','الوصف','الترتيب'],
  },
  'apify/website-content-crawler': {
    label:'Website Crawler', icon:'🌐', desc:'محتوى مواقع الويب',
    fields:[
      {id:'startUrls',label:'🔗 الروابط',type:'textarea',placeholder:'https://example.com',required:true,full:true},
      {id:'maxCrawlDepth',label:'🔄 العمق',type:'number',value:'2',placeholder:'2'},
      {id:'maxCrawlPages',label:'📄 الصفحات',type:'number',value:'10',placeholder:'10'},
    ],
    input:(f)=>({
      startUrls:f.startUrls.split('\n').filter(Boolean).map(u=>({url:u.trim()})),
      maxCrawlDepth:parseInt(f.maxCrawlDepth)||2,maxCrawlPages:parseInt(f.maxCrawlPages)||10,
    }),
    columns:['url','title','text'],
    colLabels:['الرابط','العنوان','المحتوى'],
  },
  'apify/instagram-scraper': {
    label:'Instagram Scraper', icon:'📸', desc:'منشورات وبروفايلات Instagram',
    fields:[
      {id:'directUrls',label:'🔗 روابط أو يوزرنيم',type:'textarea',
        placeholder:'https://www.instagram.com/username/\nhttps://www.instagram.com/explore/tags/hashtag/',
        required:true,full:true},
      {id:'resultsLimit',label:'📊 عدد النتائج',type:'number',value:'20',placeholder:'20'},
    ],
    input:(f)=>({
      directUrls:f.directUrls.split('\n').filter(Boolean).map(u=>u.trim()),
      resultsLimit:parseInt(f.resultsLimit)||20,
      addParentData:false,
    }),
    columns:['ownerUsername','caption','likesCount','commentsCount','timestamp','url'],
    colLabels:['المستخدم','النص','اللايكات','التعليقات','التاريخ','الرابط'],
  },
  'quacker/twitter-scraper': {
    label:'Twitter/X Scraper', icon:'🐦', desc:'تغريدات Twitter/X',
    fields:[
      {id:'searchTerms',label:'🔍 كلمة البحث أو هاشتاج',type:'text',placeholder:'#مصر أو كلمة',required:true},
      {id:'maxTweets',label:'📊 عدد التغريدات',type:'number',value:'50',placeholder:'50'},
      {id:'lang',label:'🌐 اللغة',type:'select',options:[['','كل اللغات'],['ar','العربية'],['en','الإنجليزية']]},
    ],
    input:(f)=>({
      searchTerms:[f.searchTerms],
      maxTweets:parseInt(f.maxTweets)||50,
      ...(f.lang?{lang:f.lang}:{}),
    }),
    columns:['full_text','user.name','user.screen_name','favorite_count','retweet_count','created_at'],
    colLabels:['التغريدة','الاسم','المعرف','اللايكات','ريتويت','التاريخ'],
  },
  'clockworks/free-tiktok-scraper': {
    label:'TikTok Scraper', icon:'🎵', desc:'فيديوهات TikTok',
    fields:[
      {id:'hashtags',label:'# هاشتاج',type:'text',placeholder:'dance',required:true},
      {id:'resultsPerPage',label:'📊 عدد الفيديوهات',type:'number',value:'20',placeholder:'20'},
    ],
    input:(f)=>({hashtags:[f.hashtags],resultsPerPage:parseInt(f.resultsPerPage)||20}),
    columns:['text','authorMeta.name','diggCount','shareCount','commentCount','playCount','webVideoUrl'],
    colLabels:['النص','المستخدم','اللايكات','المشاركات','التعليقات','المشاهدات','الرابط'],
  },
  'apify/facebook-pages-scraper': {
    label:'Facebook Pages', icon:'👤', desc:'صفحات Facebook',
    fields:[
      {id:'startUrls',label:'🔗 روابط الصفحات',type:'textarea',
        placeholder:'https://www.facebook.com/pagename',required:true,full:true},
    ],
    input:(f)=>({startUrls:f.startUrls.split('\n').filter(Boolean).map(u=>({url:u.trim()}))}),
    columns:['title','likes','address','phone','email','website','url'],
    colLabels:['الصفحة','اللايكات','العنوان','الهاتف','الإيميل','الموقع','الرابط'],
  },
  'junglee/amazon-product-scraper': {
    label:'Amazon Scraper', icon:'📦', desc:'منتجات Amazon',
    fields:[
      {id:'keywords',label:'🔍 المنتج',type:'text',placeholder:'laptop',required:true},
      {id:'maxItems',label:'📊 عدد المنتجات',type:'number',value:'20',placeholder:'20'},
      {id:'country',label:'🌍 الموقع',type:'select',options:[['US','Amazon.com'],['AE','Amazon.ae'],['SA','Amazon.sa'],['UK','Amazon.co.uk']]},
    ],
    input:(f)=>({keywords:[f.keywords],maxItems:parseInt(f.maxItems)||20,country:f.country||'US'}),
    columns:['title','price','currency','rating','reviewsCount','brand','asin','url'],
    colLabels:['المنتج','السعر','العملة','التقييم','التقييمات','العلامة','ASIN','الرابط'],
  },
};

// Particles
(()=>{
  const c=document.getElementById('particles');
  for(let i=0;i<40;i++){
    const p=document.createElement('div');
    p.className='particle';
    p.style.cssText=`left:${Math.random()*100}%;width:${Math.random()*3+1}px;height:${Math.random()*3+1}px;animation-duration:${Math.random()*15+8}s;animation-delay:${Math.random()*10}s;opacity:${Math.random()*.6+.2};background:hsl(${Math.random()*60+200},80%,60%)`;
    c.appendChild(p);
  }
})();

function onActorChange(){
  currentActor=document.getElementById('actorSelect').value;
  const cfg=ACTORS[currentActor];
  const badge=document.getElementById('actorBadge');
  const dyn=document.getElementById('dynamicFields');
  document.getElementById('runBtn').disabled=!cfg;
  if(!cfg){badge.style.display='none';dyn.innerHTML='';return;}
  badge.style.display='flex';
  badge.innerHTML=`<span>${cfg.icon}</span><strong>${cfg.label}</strong><span style="color:var(--text-muted)">${cfg.desc}</span>`;
  dyn.innerHTML=cfg.fields.map(f=>{
    const cls='form-group'+(f.full?' full':'');
    if(f.type==='select') return `<div class="${cls}"><label for="f_${f.id}">${f.label}</label><select id="f_${f.id}">${f.options.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></div>`;
    if(f.type==='textarea') return `<div class="${cls}"><label for="f_${f.id}">${f.label}${f.required?'<span style="color:var(--accent-red)"> *</span>':''}</label><textarea id="f_${f.id}" placeholder="${f.placeholder||''}">${f.value||''}</textarea><span class="hint-text">كل رابط في سطر منفصل</span></div>`;
    return `<div class="${cls}"><label for="f_${f.id}">${f.label}${f.required?'<span style="color:var(--accent-red)"> *</span>':''}</label><input type="${f.type}" id="f_${f.id}" placeholder="${f.placeholder||''}" value="${f.value||''}" /></div>`;
  }).join('');
}

async function runActor(){
  const cfg=ACTORS[currentActor];
  if(!cfg) return showToast('اختر Actor','error');
  const vals={};
  for(const f of cfg.fields){
    const el=document.getElementById('f_'+f.id);
    if(!el) continue;
    const v=el.value.trim();
    if(f.required&&!v) return showToast(`أدخل: ${f.label}`,'warning');
    vals[f.id]=v;
  }
  const inp=cfg.input(vals);
  startTime=Date.now();
  setLoading(true,'جاري تشغيل الـ Actor...','قد يستغرق دقيقة أو أكثر');
  setApiStatus('loading','جاري التشغيل...');
  try{
    const key=window.API_KEY||(loadSettings&&loadSettings().apifyKey);
    if(!key) return showToast('أدخل Apify API Key من الإعدادات أولا','warning');
    const actorName=cfg.actorId||currentActor;
    const actorApiId=encodeURIComponent(actorName);
    const r=await fetch(`${BASE_URL}/acts/${actorApiId}/runs?token=${key}`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(inp),
    });
    if(!r.ok){
      const e=await r.json().catch(()=>({}));
      const msg=e.error?.message||`HTTP ${r.status}: ${e.error?.type||''}`;
      if(currentActor.includes('linkedin-profiles-companies-scraper')){
        throw new Error(`LinkedIn Actor لم يبدأ: ${msg}. تأكد إن حساب Apify فيه رصيد/صلاحية Pay Per Result للـ Actor.`);
      }
      throw new Error(msg);
    }
    const d=await r.json();
    await pollRun(d.data.id,cfg);
  }catch(e){
    setLoading(false);
    setApiStatus('error','خطأ');
    showToast('❌ '+e.message,'error');
  }
}

async function pollRun(runId,cfg){
  let n=0;
  const key=window.API_KEY||(loadSettings&&loadSettings().apifyKey);
  if(!key){setLoading(false);return showToast('أدخل Apify API Key من الإعدادات أولا','warning');}
  const iv=setInterval(async()=>{
    n++;
    if(n>120){clearInterval(iv);setLoading(false);showToast('انتهى وقت الانتظار','error');return;}
    try{
      const r=await fetch(`${BASE_URL}/actor-runs/${runId}?token=${key}`);
      const d=await r.json();
      const st=d.data.status;
      document.getElementById('progressFill').style.width=Math.min(n/120*100,90)+'%';
      document.getElementById('loadingSubtext').textContent=`الحالة: ${st} (${n*3}s)`;
      if(st==='SUCCEEDED'){
        clearInterval(iv);
        document.getElementById('progressFill').style.width='100%';
        await fetchResults(d.data.defaultDatasetId,cfg);
      }else if(['FAILED','ABORTED','TIMED-OUT'].includes(st)){
        clearInterval(iv);setLoading(false);
        setApiStatus('error','فشل');
        showToast('فشل Actor: '+st,'error');
      }
    }catch(e){}
  },3000);
}

async function fetchResults(dsId,cfg){
  const key=window.API_KEY||(loadSettings&&loadSettings().apifyKey);
  if(!key){setLoading(false);return showToast('أدخل Apify API Key من الإعدادات أولا','warning');}
  setLoading(true,'جاري تحميل النتائج...','');
  try{
    const r=await fetch(`${BASE_URL}/datasets/${dsId}/items?token=${key}&format=json&clean=true`);
    const d=await r.json();
    allData=Array.isArray(d)?d:(d.items||[]);
    if(typeof cfg.transformResults==='function') allData=cfg.transformResults(allData);
    filteredData=[...allData];
    currentPage=1;sortCol=null;
    const el=((Date.now()-startTime)/1000).toFixed(1);
    document.getElementById('totalResults').textContent=allData.length;
    document.getElementById('searchTime').textContent=el+'s';
    renderTable(cfg);
    document.getElementById('resultsSection').style.display='block';
    document.getElementById('emptyState').style.display='none';
    setApiStatus('ready','تم بنجاح');
    showToast(`✅ ${allData.length} نتيجة`,'success');
  }catch(e){showToast('خطأ في جلب البيانات: '+e.message,'error');}
  finally{setLoading(false);}
}

function renderTable(cfg){
  if(!cfg) cfg=ACTORS[currentActor];
  if(!cfg) return;
  const cols=cfg.columns, labels=cfg.colLabels;
  document.getElementById('tableHead').innerHTML=`<tr>
    <th class="row-cb"><input type="checkbox" id="selectAll" onchange="toggleSelectAll()"/></th>
    ${cols.map((c,i)=>`<th onclick="sortBy('${c}')" id="th_${c}">${labels[i]||c}</th>`).join('')}
    <th>إجراءات</th>
  </tr>`;
  const start=(currentPage-1)*PAGE_SIZE;
  const page=filteredData.slice(start,start+PAGE_SIZE);
  document.getElementById('tableBody').innerHTML=page.map((row,idx)=>`
    <tr id="row_${start+idx}">
      <td class="row-cb"><input type="checkbox" class="row-cb-input" data-idx="${start+idx}" onchange="onRowCheck(${start+idx})"/></td>
      ${cols.map(c=>`<td title="${String(getVal(row,c)).replace(/"/g,'&quot;')}">${fmtCell(c,getVal(row,c))}</td>`).join('')}
      <td><div class="action-btns">
        ${getContact(row,'phone')?`<button class="btn-row-wa" onclick="sendOne('whatsapp',${start+idx})">💬 WA</button>`:''}
        ${getContact(row,'email')?`<button class="btn-row-mail" onclick="sendOne('gmail',${start+idx})">📧 Mail</button>`:''}
      </div></td>
    </tr>`).join('')||'<tr><td colspan="99" style="text-align:center;padding:2rem;color:var(--text-muted)">لا توجد نتائج</td></tr>';
  document.getElementById('filteredCount').textContent=filteredData.length;
  renderPagination();
  updateSelectionUI();
}

function sendOne(mode,idx){
  const row=filteredData[idx];
  if(!row) return;
  const contact=getContact(row,mode==='whatsapp'?'phone':'email');
  if(!contact) return showToast('لا توجد بيانات اتصال','warning');
  selectedRows=[row];
  openSendModal(mode);
}

function getSelectedRows(){
  const checked=document.querySelectorAll('.row-cb-input:checked');
  return Array.from(checked).map(cb=>filteredData[parseInt(cb.dataset.idx)]).filter(Boolean);
}

function onRowCheck(){
  updateSelectionUI();
  const sel=getSelectedRows();
  document.getElementById('btnSendWa').disabled=sel.length===0;
  document.getElementById('btnSendMail').disabled=sel.length===0;
  document.getElementById('selectedCount').textContent=sel.length;
}

function toggleSelectAll(){
  const checked=document.getElementById('selectAll').checked;
  document.querySelectorAll('.row-cb-input').forEach(cb=>{cb.checked=checked;});
  onRowCheck();
}

function updateSelectionUI(){
  const sel=getSelectedRows().length;
  document.getElementById('selectedCount').textContent=sel;
  document.getElementById('btnSendWa').disabled=sel===0;
  document.getElementById('btnSendMail').disabled=sel===0;
  document.getElementById('selectionInfo').textContent=sel?`${sel} صف محدد`:'';
}

function getVal(obj,key){
  if(!obj) return '';
  if(key.includes('.')){return key.split('.').reduce((o,k)=>(o&&o[k]!=null?o[k]:''),obj);}
  const v=obj[key];
  if(v==null) return '';
  if(Array.isArray(v)) return v.join(', ');
  if(typeof v==='object') return JSON.stringify(v);
  return v;
}

function fmtCell(col,val){
  if(val===''||val==null) return '<span style="color:var(--text-muted)">—</span>';
  const s=String(val);
  if(s.startsWith('http')) return `<a href="${s}" target="_blank">${s.length>45?s.slice(0,45)+'…':s}</a>`;
  if((col.includes('score')||col.includes('rating'))&&!isNaN(val)){
    const n=parseFloat(val);
    return `<span class="stars">${'★'.repeat(Math.round(n))}${'☆'.repeat(5-Math.round(n))}</span> ${n.toFixed(1)}`;
  }
  if(s.length>120) return `<span title="${s.replace(/"/g,'&quot;')}">${s.slice(0,120)}…</span>`;
  return s;
}

function sortBy(col){
  if(sortCol===col) sortDir*=-1; else{sortCol=col;sortDir=1;}
  filteredData.sort((a,b)=>{
    const av=getVal(a,col),bv=getVal(b,col);
    if(!isNaN(av)&&!isNaN(bv)) return(Number(av)-Number(bv))*sortDir;
    return String(av).localeCompare(String(bv))*sortDir;
  });
  document.querySelectorAll('thead th').forEach(th=>th.classList.remove('sort-asc','sort-desc'));
  const th=document.getElementById('th_'+col);
  if(th) th.classList.add(sortDir===1?'sort-asc':'sort-desc');
  currentPage=1;renderTable();
}

function filterTable(){
  const q=document.getElementById('tableFilter').value.toLowerCase();
  filteredData=allData.filter(row=>Object.values(row).some(v=>String(v).toLowerCase().includes(q)));
  currentPage=1;renderTable();
}

function renderPagination(){
  const total=Math.ceil(filteredData.length/PAGE_SIZE);
  const pg=document.getElementById('pagination');
  if(total<=1){pg.innerHTML='';return;}
  let h=`<button class="page-btn" onclick="goPage(${currentPage-1})" ${currentPage===1?'disabled':''}>‹ السابق</button>`;
  const s=Math.max(1,currentPage-2),e=Math.min(total,s+4);
  for(let i=s;i<=e;i++) h+=`<button class="page-btn ${i===currentPage?'active':''}" onclick="goPage(${i})">${i}</button>`;
  h+=`<button class="page-btn" onclick="goPage(${currentPage+1})" ${currentPage===total?'disabled':''}>التالي ›</button>`;
  h+=`<span style="font-size:.78rem;color:var(--text-muted);margin-right:8px">${filteredData.length} نتيجة</span>`;
  pg.innerHTML=h;
}

function goPage(n){
  const total=Math.ceil(filteredData.length/PAGE_SIZE);
  if(n<1||n>total) return;
  currentPage=n;renderTable();
  document.querySelector('.table-wrapper').scrollTop=0;
}

function exportToExcel(){
  if(!allData.length) return showToast('لا بيانات','warning');
  const cfg=ACTORS[currentActor];
  const rows=filteredData.map(row=>{
    const o={};
    if(cfg) cfg.columns.forEach((c,i)=>{o[cfg.colLabels[i]||c]=getVal(row,c);});
    else Object.keys(row).forEach(k=>{o[k]=typeof row[k]==='object'?JSON.stringify(row[k]):row[k];});
    return o;
  });
  const ws=XLSX.utils.json_to_sheet(rows);
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Results');
  XLSX.writeFile(wb,`apify_${Date.now()}.xlsx`);
  showToast('✅ تم التصدير!','success');
}

function exportToCSV(){
  if(!allData.length) return showToast('لا بيانات','warning');
  const cfg=ACTORS[currentActor];
  const headers=cfg?cfg.colLabels:Object.keys(allData[0]);
  const cols=cfg?cfg.columns:Object.keys(allData[0]);
  const rows=[headers.join(','),...filteredData.map(row=>cols.map(c=>`"${String(getVal(row,c)).replace(/"/g,'""')}"`).join(','))];
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.join('\n')],{type:'text/csv;charset=utf-8'}));
  a.download=`apify_${Date.now()}.csv`;a.click();
  showToast('✅ تم تصدير CSV!','success');
}

function exportToJSON(){
  if(!allData.length) return showToast('لا بيانات','warning');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(filteredData,null,2)],{type:'application/json'}));
  a.download=`apify_${Date.now()}.json`;a.click();
  showToast('✅ تم تصدير JSON!','success');
}

function setLoading(show,text,sub){
  document.getElementById('loadingOverlay').style.display=show?'flex':'none';
  if(show){
    document.getElementById('loadingText').textContent=text||'جاري...';
    document.getElementById('loadingSubtext').textContent=sub||'';
    document.getElementById('runInfo').style.display='flex';
    document.getElementById('runStatus').textContent=text||'';
    document.getElementById('progressFill').style.width='10%';
  }else{
    document.getElementById('runInfo').style.display='none';
  }
}

function setApiStatus(state,text){
  const dot=document.getElementById('apiStatus');
  dot.className='status-dot';
  if(state==='loading') dot.classList.add('loading');
  if(state==='error') dot.classList.add('error');
  document.getElementById('apiStatusText').textContent=text;
}

function showToast(msg,type='info'){
  const icons={success:'✅',error:'❌',warning:'⚠️',info:'ℹ️'};
  const t=document.createElement('div');
  t.className=`toast ${type}`;
  t.innerHTML=`<span>${icons[type]||''}</span><span>${msg}</span>`;
  document.getElementById('toastContainer').appendChild(t);
  setTimeout(()=>{t.style.opacity='0';t.style.transition='opacity .4s';setTimeout(()=>t.remove(),400);},4000);
}
