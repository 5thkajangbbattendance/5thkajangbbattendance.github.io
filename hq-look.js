/* ---------- New look (January 2027) ----------
   Everything the new look adds to Parade HQ, in one place; its styles are in hq-look.css. build.js puts both into app.html.
   It only changes what pages look like and how the menu is grouped. Saving, permissions and marking hours are the same code
   as before: the same functions are called, and every page keeps its own address (#leave, #badges ...).
   The Owner picks New look or Old look in Settings. It is saved in config/org (look:'old', or nothing for new), so every
   staff device follows, and a copy is kept on the device (bb-look) so the page opens in the right look straight away. */
/* a place in the menu: its id, its name, its picture, its pages */
var N2P=[['today','Home','home',['command','members','desk']],['attendance','Attendance','members',['sheet','report','leave','set']],
  ['calendar','Calendar','dates',['dates']],['duty','Duty roster','duty',['duty']],['people','People','roster',['person','roster','promo','badges']],
  ['mlogins','Member logins','mlogins',['mlogins']],['cs','Community Service','cs',['cs']],['uniform','Uniform','orders',['orders','unisetup']],['inventory','Inventory','inventory',['inventory']],
  ['website','Website','website',['website','notices','forms','enquiries']],['staff','Staff','staff',['staff','changes','activity']]];
/* short names for the bar at the bottom of a phone */
var N2SH={'Duty roster':'Duty','Member profiles':'Profiles','Member logins':'Logins','Community Service':'Service','Leave requests':'Leave','Notice board':'Notices','Set Marks':'Marks'};
ICON.home=I+'<path d="M3.500 10.800 12 3.800l8.500 7"/><path d="M5.500 9.300V20h13V9.300"/><path d="M9.800 20v-5.800h4.400V20"/></svg>';
ICON.menu=I+'<path d="M4 6.500h16M4 12h16M4 17.500h16"/></svg>';
var N2G=['sq1','sq2','sq3','sq4','primers','officers','helper'];
var N2S={g:'',rec:'',had:'',op:'',hit:'',undo:[],off:false,list:false,y:'',half:null,sg:'all'};
var N2V={command:n2Today,members:n2Today,desk:n2Today};
VIEWS.sheet=n2Sheet;

function n2On(){return document.documentElement.classList.contains('n2');}
function n2Wide(){return !window.matchMedia||matchMedia('(min-width:1000px)').matches;}
/* Dark or light, worked out once for the whole sheet, and the phone's own status bar in the colour of the frame. */
function n2Paint(){
  var r=document.documentElement, dk=isDark(), m=document.querySelector('meta[name=theme-color]');
  r.classList.toggle('dk',dk);
  if(m){var c=n2On()&&hexRgb(getComputedStyle(r).getPropertyValue('--deep').trim());m.content=c?rgbHex(dk?mixRgb([4,6,11],c,.66):c):'#0b1736';}
  var t=$('#n2Theme'); if(t){var v=themeMode();t.innerHTML=ICON[v==='light'?'sun':v==='dark'?'moon':'monitor']+'<span>'+(v==='light'?'Light':v==='dark'?'Dark':'Auto')+'</span>';t.setAttribute('aria-label','Theme: '+THEME_LABEL[v]+'. Press to change');}
}
if(window.matchMedia){
  var n2Mq=function(q,f){var m=matchMedia(q);if(m.addEventListener)m.addEventListener('change',f);else if(m.addListener)m.addListener(f);};
  n2Mq('(prefers-color-scheme: dark)',n2Paint);
  n2Mq('(min-width:1000px)',function(){if(n2On()&&ready&&ME)scheduleRender();});
}
/* New look or old look. Called with what config/org says, and by the picker in Settings. */
function n2Set(look){
  var on=look!=='old', was=n2On();
  try{if(on)localStorage.removeItem('bb-look');else localStorage.setItem('bb-look','old');}catch(e){}
  if(on===was) return;
  document.documentElement.classList.toggle('n2',on); var s=document.getElementById('n2css'); if(s) s.media=on?'all':'not all';
  if(!on){['n2-today','n2-reg','n2-solo','pg-forms'].forEach(function(c){document.body.classList.remove(c);});['#n2Band','#n2Mf','#n2Mn'].forEach(function(q){dropEl($(q));});$('#sideNav').innerHTML='';}
  N2S.rec=''; applyAppearance();
  if(ready&&ME&&!document.body.classList.contains('login-mode')){buildNav();route();}
  if(LSC.el){lscTheme();lscPaint();}
}
/* Settings: two little pictures, Owner only. */
function n2PickHTML(){
  var on=n2On(), pic=function(nw){var c=nw?'var(--deep)':'#142B57';return '<svg viewBox="0 0 120 66" width="100%" aria-hidden="true" style="display:block;margin-bottom:8px;border-radius:9px"><rect width="120" height="66" fill="'+(nw?c:'#F5F7FA')+'"/>'+
    (nw?'<rect x="24" y="4" width="92" height="58" rx="6" fill="#F2F2F5"/><rect x="5" y="16" width="15" height="7" rx="3" fill="#fff"/><circle cx="39" cy="20" r="7" fill="none" stroke="#17804F" stroke-width="3"/>'+[52,67,82,97].map(function(x,i){return '<rect x="'+x+'" y="12" width="13" height="16" rx="3" fill="'+(i===1?c:'#fff')+'"/>';}).join('')+'<rect x="30" y="33" width="80" height="24" rx="4" fill="#fff"/>'
      :'<rect width="26" height="66" fill="'+c+'"/>'+[14,24,34,44].map(function(y){return '<rect x="5" y="'+y+'" width="16" height="4" rx="2" fill="#fff" opacity=".55"/>';}).join('')+[32,61,90].map(function(x){return '<rect x="'+x+'" y="10" width="25" height="15" rx="3" fill="#fff" stroke="#D6DDE8"/>';}).join('')+'<rect x="32" y="31" width="83" height="28" rx="3" fill="#fff" stroke="#D6DDE8"/>')+'</svg>';};
  return '<div class="field"><span>Look</span><div class="n2-pick">'+[['new','New look'],['old','Old look']].map(function(o){return '<button type="button" data-look-opt="'+o[0]+'" aria-pressed="'+((o[0]==='new')===on)+'">'+pic(o[0]==='new')+o[1]+'</button>';}).join('')+'</div><small>Changes it for every staff login.</small></div>';
}
function n2Choose(look){
  var old=(ST.org||{}).look;
  ST.org=Object.assign({},ST.org); if(look==='old') ST.org.look='old'; else delete ST.org.look;
  n2Set(look);
  return Store.commit([{path:'config/org',merge:true,data:{look:look==='old'?'old':DEL}}]).then(function(){toast(look==='old'?'Old look is on':'New look is on');},function(e){
    ST.org=Object.assign({},ST.org); if(old) ST.org.look=old; else delete ST.org.look; n2Set(old); toast(e.message);});
}

/* ---------- menu: the places; the pages of a place are tabs ---------- */
function n2Pages(pl){return pl[3].filter(canSee);}
function n2Places(){return N2P.filter(function(pl){return n2Pages(pl).length;});}
function n2PlaceOf(h){return N2P.filter(function(pl){return pl[3].indexOf(h)>=0;})[0];}
function n2IsToday(){return n2On()&&/^(command|members|desk)$/.test(currentPage);}
function n2Name(id){return id==='cs'?'Community Service':pageOf(id).label;}
/* A place of which this login has one page only goes by the name of that page, e.g. Enquiries and not Website. */
function n2One(pl){var p=n2Pages(pl);return p.length===1&&pl[3].length>1&&!/^(today|uniform)$/.test(pl[0])?p[0]:'';}
function n2Label(pl){var o=n2One(pl);return o?n2Name(o):pl[1];}
function n2Link(pl,short){var n=n2Label(pl);return '<a href="#'+(pl[0]==='today'&&canSee('command')?'command':n2Pages(pl)[0])+'" data-place="'+pl[0]+'" data-pages="'+n2Pages(pl).join(' ')+'">'+(ICON[n2One(pl)]||ICON[pl[2]])+(short||!N2SH[n]?'<span>'+esc(short&&N2SH[n]||n)+'</span>':'<span class="fl">'+esc(n)+'</span><span class="sh">'+esc(N2SH[n])+'</span>')+'</a>';}
function n2Nav(){
  if(N2S.me!==ME.uid){N2S.me=ME.uid;N2S.undo=[];N2S.g=N2S.rec=N2S.op='';N2S.sg='all';}   /* someone else signed in on this device */
  var pls=n2Places();
  $('#sideNav').innerHTML='<button type="button" class="n2-find" data-act="n2find" aria-keyshortcuts="/">'+ICON.search+'<span>Search</span><kbd aria-hidden="true">/</kbd></button>'+pls.map(function(pl){return n2Link(pl);}).join('');
  $('#sideNav').style.setProperty('--n',pls.length);
  document.body.classList.toggle('n2-solo',pls.length<2);   /* one place only: no bar at the bottom and no menu button */
  /* the name opens Settings (theme, sign out and, for the Owner, everything else) */
  $('#sideUser').innerHTML='<button class="netchip" type="button" data-act="netInfo" hidden></button><div class="n2-ft"><a class="n2-sb" href="'+esc(ROOT||'../')+'" aria-label="Public site" title="Public site">'+ICON.arrowur+'<span>Public site</span></a><button type="button" class="n2-sb" id="n2Theme" data-act="theme"></button></div>'+
    '<div class="n2-me"><button type="button" class="n2-who" data-act="settings" aria-label="'+esc(ME.name)+': settings and account" title="Settings and account">'+avatar(ME.name)+'<span class="grow"><b>'+esc(ME.name)+'</b><span class="r">'+esc(dutyLine())+'</span></span></button>'+(MODE==='firebase'||VA?'<button class="ibtn sm" type="button" data-act="signOut" aria-label="'+(VA?'Stop viewing':'Sign out')+'">'+ICON.out+'</button>':'')+'</div>';
  $('#bnav').innerHTML=pls.slice(0,5).map(function(pl){return n2Link(pl,true);}).join('');
  if(!$('#n2Mn')) $('.mtop').insertAdjacentHTML('afterbegin','<button class="ibtn" id="n2Mn" type="button" data-act="more" aria-label="Menu" aria-haspopup="dialog">'+ICON.menu+'</button>');
  if(!$('#n2Mf')) $('#mAvatar').insertAdjacentHTML('beforebegin','<button class="ibtn" id="n2Mf" type="button" data-act="n2find" aria-label="Search">'+ICON.search+'</button>');
  if(!$('#n2Band')) $('.mtop').insertAdjacentHTML('afterend','<div class="n2-band" id="n2Band"></div>');
  n2Paint(); netPaint();
}
/* Which place is open, and the title in the phone's top bar. */
function n2Route(h){
  var pl=n2PlaceOf(h);
  $$('#sideNav a,#bnav a').forEach(function(a){if(pl&&a.dataset.place===pl[0])a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('#mTitle').textContent=!pl||pl[0]==='today'?'Parade HQ':n2Label(pl); $('#mTitle').style.setProperty('--l',Math.max(9,$('#mTitle').textContent.length));   /* a long title is a little smaller, never cut */
  N2S.rec=''; N2S.had='';
  document.body.classList.toggle('n2-today',n2IsToday()); document.body.classList.toggle('pg-forms',currentPage==='forms');
  /* an old link to Staff Attendance or Members opens Today with one of that page's groups */
  if(h==='desk'&&!/^(officers|primers|helper)$/.test(N2S.g)) N2S.g=N2G.filter(function(g){return !/^sq/.test(g)&&pageSees(g)&&inGroup(g).length;})[0]||'';
  if(h==='members'&&!/^sq/.test(N2S.g)) N2S.g=N2G.filter(function(g){return /^sq/.test(g)&&pageSees(g);})[0]||'';
}
function n2Counts(){return {leave:can('leave')?lvNewIds().length:0,enquiries:can('enquiries')?newEnquiries().length:0,orders:can('orders')?newOrders().length:0,forms:can('notices')?newResponses().length:0};}
function n2Badges(){
  var c=n2Counts(), put=function(a,n){var b=$('.nbadge',a);if(!n){dropEl(b);return;}if(!b){b=document.createElement('span');b.className='nbadge';a.appendChild(b);}b.textContent=n;b.setAttribute('aria-label',n+' new');};
  var sum=function(ids){return ids.reduce(function(s,id){return s+(c[id]||0);},0);}, dock=[];
  $$('#bnav a[data-pages]').forEach(function(a){dock=dock.concat(a.dataset.pages.split(' '));});
  $$('#sideNav a[data-pages],#bnav a[data-pages]').forEach(function(a){put(a,sum(a.dataset.pages.split(' ')));});
  var mn=$('#n2Mn'); if(mn){var k=sum(Object.keys(c).filter(function(id){return dock.indexOf(id)<0;}));put(mn,k);mn.setAttribute('aria-label','Menu'+(k?', '+k+' new':''));}
  $$('.n2-tabs a').forEach(function(a){put(a,c[a.dataset.tab]||0);});
}
function n2Tabs(h){
  var pl=n2PlaceOf(h), ids=pl?n2Pages(pl):[]; if(ids.length<2) return '';
  return '<nav class="n2-tabs" aria-label="'+esc(pl[1])+'">'+ids.map(function(id){return '<a href="#'+id+'" data-tab="'+id+'"'+(id===h?' aria-current="page"':'')+'>'+esc(n2Name(id))+'</a>';}).join('')+'</nav>';
}
/* After a page is drawn: its place as the title, the tabs under it (on phones they sit in the coloured top), and the counts. */
function n2After(){
  var band=$('#n2Band'), html='', ph=$('.ph',view), h1=ph&&$('h1',ph), pg=pageOf(currentPage);
  document.body.classList.toggle('n2-reg',!!$('.td.at-reg.one',view));
  if(n2IsToday()){
    var td=$('.td',view); if(td) $$('.bk-strip,.ro-note',td).forEach(function(x){view.insertBefore(x,td);});
    netPaint();
  } else if(h1&&pg&&!ROUTE_ARG&&h1.textContent.trim()===pg.label){
    html=n2Tabs(currentPage); ph.classList.add('n2-top');
    if(!html) h1.textContent=n2Name(currentPage);
    if(html){h1.innerHTML=esc(n2PlaceOf(currentPage)[1])+'<span class="sr">: '+esc(pg.label)+'</span>';ph.insertAdjacentHTML('afterend',html);}
  }
  if(band&&band.dataset.h!==html){band.dataset.h=html;band.innerHTML=html;}
  n2Badges();
  $$('.n2-tabs').forEach(function(t){var a=$('[aria-current]',t);if(a&&t.scrollWidth>t.clientWidth)t.scrollLeft=a.offsetLeft-(t.clientWidth-a.offsetWidth)/2;});
  if(currentPage==='inventory') n2Inventory();
}
/* A redraw replaces the buttons: put the cursor back on the one that had it. */
function n2Key(el){if(!el||!view.contains(el)||!el.dataset||!el.dataset.act)return '';return ['act','p','s','g','id','v','d'].filter(function(k){return el.dataset[k]!=null;}).map(function(k){return '[data-'+k+'="'+String(el.dataset[k]).replace(/["\\]/g,'\\$&')+'"]';}).join('');}
function n2Focus(key){if(!key||document.querySelector('.modal-wrap')||(document.activeElement&&document.activeElement!==document.body))return;var e=$$(key,view).filter(function(x){return !x.disabled&&x.offsetParent;})[0];if(e)try{e.focus({preventScroll:true});}catch(x){}}
/* Inventory is its own page in a frame: give it the same colours and letters. */
function n2Inventory(){
  var f=$('#invFrame'); if(!f) return;
  var go=function(){try{
    var d=f.contentDocument; if(!d||!d.head) return; var s=d.getElementById('n2inv'); if(!n2On()){if(s)s.remove();return;}
    if(!s){s=d.createElement('style');s.id='n2inv';d.head.appendChild(s);var l=document.querySelector('link[href*="Figtree"]');if(l)d.head.appendChild(l.cloneNode());}
    var c=getComputedStyle(document.documentElement), v=['bg','surface','surface-2','surface-3','ink','ink-2','muted','line','line-strong','acc','p','p-bg','p-bd','l','l-bg','l-bd','a','a-bg','a-bd','shadow','gold','brass','gold-on-dark','deep'].map(function(k){return '--'+k+':'+c.getPropertyValue('--'+k).trim();});
    var css='html:root:root{'+v.join(';')+';--acc-text:'+c.getPropertyValue('--acc-tl')+';--accent:'+(isDark()?c.getPropertyValue('--acc-td'):c.getPropertyValue('--acc'))+';--accent-ink:'+(isDark()?'#0B0E14':'#fff')+';--f:Figtree,system-ui,sans-serif;--fd:var(--f);--fn:var(--f)}'+(isDark()?'html:root:root{--acc-text:'+c.getPropertyValue('--acc-td')+'}':'')+
      'html:root:root{--r-card:18px;--r-ctl:12px}select,input,button{font-family:var(--f)!important}'+(n2Wide()?'':'.page.page{padding:14px 16px 30px}');
    if(s.textContent!==css) s.textContent=css;
  }catch(e){}};
  if(!f.dataset.n2){f.dataset.n2='1';f.addEventListener('load',go);} go();
}

/* ---------- search: a page or a person ---------- */
function n2Hits(q){
  var w=q.toLowerCase().trim().split(/\s+/).filter(Boolean), ok=function(s){s=s.toLowerCase();return w.every(function(x){return s.indexOf(x)>=0;});}, out=[];
  n2Places().forEach(function(pl){if(pl[0]==='today'){if(ok('Home today attendance mark parade'))out.push(['g:'+(canSee('command')?'command':n2Pages(pl)[0]),ICON[pl[2]],'Home','']);return;}
    var o=n2One(pl);n2Pages(pl).forEach(function(id){var n=n2Name(id);if(ok((o?'':pl[1]+' ')+n))out.push(['g:'+id,ICON[id]||ICON[pl[2]],n,o||pl[1]===n?'':pl[1]]);});});
  if(w.length&&canSee('person')) out=pfPool().filter(function(p){return ok([p.name,dispName(p),pfCn(p),p.rank||'',GROUP_LABEL[groupOf(p)],DIV_LABEL[divOf(p)]||''].join(' '));}).map(function(p,i){var n=' '+stripRank(p.name).toLowerCase(),k=w.filter(function(x){return n.indexOf(' '+x)>=0;}).length;return {p:p,k:k*1e4-i};}).sort(function(a,b){return b.k-a.k;}).slice(0,8).map(function(x){var p=x.p;return ['p:'+p.id,'',stripRank(p.name),[p.rank,GROUP_LABEL[groupOf(p)],p.active===false?'not on the roll':''].filter(Boolean).join(' · '),p.name];}).concat(out);
  return out.length?out.map(function(r,i){return '<li'+(i?'':' class="on"')+'><button type="button" data-m="'+esc(r[0])+'">'+(r[1]?'<span class="wl-i">'+r[1]+'</span>':avatar(r[4]))+'<span><b>'+esc(r[2])+'</b>'+(r[3]?'<small>'+esc(r[3])+'</small>':'')+'</span></button></li>';}).join(''):'<li><p class="empty">Nothing matches.</p></li>';
}
RO_ACT.n2find=1;
ACT.n2find=function(){
  if($('.n2-srch')) return;
  openModal({title:'Search',keepActions:true,selfFocus:true,actions:[],
    html:'<div class="searchbox">'+ICON.search+'<input class="input" type="search" id="n2q" placeholder="'+(canSee('person')?'Name or page':'Page')+'" aria-label="Search" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go"></div><ul class="n2-res" id="n2r">'+n2Hits('')+'</ul>',
    onOpen:function(w){
      w.classList.add('n2-srch'); var i=$('#n2q',w), l=$('#n2r',w); i.focus();
      i.addEventListener('input',function(){l.innerHTML=n2Hits(i.value);l.scrollTop=0;});
      i.addEventListener('keydown',function(e){
        var a=$$('li',l), k=a.findIndex(function(x){return x.classList.contains('on');});
        if(e.key==='Enter'){e.preventDefault();var b=a[Math.max(k,0)]&&$('button',a[Math.max(k,0)]);if(b)b.click();}
        else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&a.length){e.preventDefault();var n=(k+(e.key==='ArrowDown'?1:-1)+a.length)%a.length;a.forEach(function(x,j){x.classList.toggle('on',j===n);});a[n].scrollIntoView({block:'nearest'});}
      });
    }}).then(function(v){if(!v)return;if(v.slice(0,2)==='p:')pfGo(v.slice(2));else if(v.slice(0,2)==='g:')location.hash='#'+v.slice(2);});
};
document.addEventListener('keydown',function(e){if(!n2On()||!ready||!ME||e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey||document.body.classList.contains('login-mode'))return;var a=document.activeElement;if(a&&(/INPUT|TEXTAREA|SELECT/.test(a.tagName)||a.isContentEditable)||document.querySelector('.modal-wrap')||LSC.el)return;e.preventDefault();ACT.n2find();});
/* Phones and tablets: every place, in a menu that comes in from the left. */
function n2More(){
  var c=n2Counts(), pl0=n2PlaceOf(currentPage);
  openModal({title:'Parade HQ',keepActions:true,actions:[],html:'<nav class="n2-dn" aria-label="Menu">'+n2Places().map(function(pl){var k=n2Pages(pl).reduce(function(n,id){return n+(c[id]||0);},0);
      return n2Link(pl).replace('<a ','<a data-m="'+pl[0]+'"'+(pl===pl0?' aria-current="page" ':' ')).replace('</a>',(k?'<span class="nbadge" aria-label="'+k+' new">'+k+'</span>':'')+'</a>');}).join('')+'</nav>'+
      '<a class="n2-out" href="'+esc(ROOT||'../')+'">'+ICON.arrowur+'<span>Public site</span></a>',
    onOpen:function(w){
      w.classList.add('n2-drw'); $('.modal',w).setAttribute('aria-label','Menu'); $('.modal',w).removeAttribute('aria-labelledby');
      $('#mdl-t',w).insertAdjacentHTML('beforeend','<small>'+esc($('#topOrg').textContent)+'</small>');
      /* the phone's own back button, or anything else that changes the page, closes it */
      var bye=function(){window.removeEventListener('hashchange',bye);if(w.isConnected)$('[data-m="__close"]',w).click();}; window.addEventListener('hashchange',bye);
    }});
}

/* ---------- Today: who is here, one group at a time ---------- */
/* Every group this login may see on Command, Members or Staff Attendance; only the last two open a group to mark. */
/* Worked out once for each drawing of the page, not once for each name. */
var N2C={};
function n2Dates(){return N2C.d||(N2C.d=paradeDates());}
function n2In(g){if(!N2C.g){N2C.g={};roll().forEach(function(p){var k=groupOf(p);(N2C.g[k]=N2C.g[k]||[]).push(p);});}return N2C.g[g]||[];}
function n2Gs(){var cmd=canSee('command');return N2G.filter(function(g){return ((cmd&&sees(g))||pageSees(g))&&(g!=='helper'||n2In(g).length);});}
/* A login with two or three groups (a parade commander): on a phone the names open under the cards, not on a screen of their own. */
function n2Few(gs){return !n2Wide()&&gs.length>1&&gs.length<=3;}
function n2Pick(gs){var r=gs.filter(pageSees);if(!r.length)return '';if(r.indexOf(ROUTE_ARG)>=0)N2S.g=ROUTE_ARG;if(r.indexOf(N2S.g)<0)N2S.g=r[0];return N2S.g;}
function n2State(){
  var s=paradeState(D), t=today(), pd=ST.parades[D]||{};
  if(s.st==='off') return ['done','Parade off'];
  if(s.st==='dismissed') return ['done',D<t&&!hasMarks(D)&&pd.status!=='dismissed'?'No parade':'Dismissed'];
  if(s.shut) return ['shut',D===t&&isSat(D)?'Opens '+OPEN_LABEL:D>t?'Not open yet':'Closed'];
  return ['',D===t&&!pd.keepOpen?'Open until '+AUTO_CUT_LABEL:'Open'];
}
/* one tick is one person, with a small space between the groups */
function n2Ring(gs,d){
  var n=0,k=0,out='',ms=gs.map(n2In); ms.forEach(function(m){n+=m.length;}); if(!n) return '';
  var gap=gs.length>1?.9:0, tot=n+gs.length*gap, w=Math.min(6,270/tot*.58);
  ms.forEach(function(m){m.forEach(function(p){var a=(k+.5)/tot*2*Math.PI-Math.PI/2,c=Math.cos(a),s=Math.sin(a),v=markOf(d||D,p.id);out+='<line class="'+(v==='U'?'':'s1-'+v)+'" x1="'+(50+38.5*c).toFixed(2)+'" y1="'+(50+38.5*s).toFixed(2)+'" x2="'+(50+46*c).toFixed(2)+'" y2="'+(50+46*s).toFixed(2)+'"/>';k++;});k+=gap;});
  return '<svg viewBox="0 0 100 100" stroke-width="'+w.toFixed(2)+'" aria-hidden="true">'+out+'</svg>';
}
function n2Strip(mem,d){return '<span class="n2-strip" aria-hidden="true">'+mem.map(function(p){var v=markOf(d||D,p.id);return '<i'+(v==='U'?'':' class="s1-'+v+'"')+'></i>';}).join('')+'</span>';}
function n2Card(g,cur,few){
  var m=n2In(g), c=countsOn(D,m), n=m.length-c.U, done=m.length&&!c.U, ok=pageSees(g), lab=GROUP_LABEL[g]+': '+n+' of '+m.length+' marked';
  var html='<span class="t"><b>'+GROUP_LABEL[g]+'</b>'+(done?'<span class="ok">'+ICON.check+'</span>':'')+'</span><span class="n">'+n+'<small>/'+m.length+'</small></span>'+n2Strip(m);
  return '<li>'+(ok?'<button type="button" class="td-g" data-act="n2g" data-g="'+g+'" aria-pressed="'+(g===cur&&(n2Wide()||few))+'" aria-label="'+lab+'">'+html+'</button>':'<div class="td-g" role="img" aria-label="'+lab+'">'+html+'</div>')+'</li>';
}
/* The last parades before the date shown, in the same year. */
function n2Past(){return n2Dates().filter(function(d){return d<D&&d.slice(0,4)===D.slice(0,4);}).slice(-9);}
function n2Asked(){var m={};if(can('leave'))lvNewIds().forEach(function(k){var r=lvGet(k);if((r.dates||[]).indexOf(D)>=0){var p=lvWho(r);if(p)m[p.id]=1;}});return m;}
function n2Marks(p){
  var s=markOf(D,p.id), ok=canMark(p,D), lv=canLeave(), lock=ok&&heldMark(markRec(D,p.id))&&!lv, ks=MARKS.filter(function(k){return k!=='E'||lv||s==='E';}); if(lock) ok=false;
  return '<div class="marks'+(ks.length===4?' n4':'')+(s!=='U'?' mkd':'')+'" role="group" aria-label="Mark '+esc(stripRank(p.name))+'"'+(lock?' title="'+(s==='E'?'On leave':'Leave declined')+'. Only logins that handle leave requests can change it."':'')+'>'+ks.map(function(k){
    return '<button type="button" class="mk'+(N2S.hit===p.id+k?' hit':'')+'" data-act="mark" data-p="'+esc(p.id)+'" data-s="'+k+'" aria-pressed="'+(s===k)+'" aria-label="'+STATUS[k]+'" title="'+STATUS[k]+' ('+POINTS[k]+' point'+(POINTS[k]===1?'':'s')+')"'+(ok?'':' disabled')+'><b class="mk-c">'+MCODE[k]+'</b><span class="mk-w">'+(k==='H'?'Half':MSHORT[k])+'</span></button>';}).join('')+'</div>';
}
function n2Row(p,ds,asked){
  var s=markOf(D,p.id), rec=markRec(D,p.id), memo=memoOf(rec), note=canMemo(p,D), nm=esc(stripRank(p.name)), r=pfAtt(p.id,D.slice(0,4),n2Dates()).rate;
  return '<li class="row s-'+s+(N2S.rec===p.id?' sel':'')+'" data-pid="'+esc(p.id)+'"><div class="rg-nm"><div class="rg-x"><button type="button" class="rg-n" data-act="n2rec" data-p="'+esc(p.id)+'">'+avatar(p.name)+'<span class="nm"><b>'+nm+'</b>'+(p.squadLeader?'<span class="tag">Squad leader</span>':'')+'</span></button>'+
      (asked[p.id]?'<p class="ask">Asked for leave</p>':'')+(rec&&(rec.s==='E'||rec.lk)&&rec.why?'<p class="why">'+esc(rec.why)+'</p>':'')+
      (memo?(note?'<button type="button" class="mk-note" data-act="mkNote" data-p="'+esc(p.id)+'" aria-label="Note for '+nm+': '+esc(memo)+'. Change it">'+esc(memo)+'</button>':'<p class="mk-note">'+esc(memo)+'</p>'):'')+'</div>'+
      (note&&!memo?'<button type="button" class="rg-add" data-act="mkNote" data-p="'+esc(p.id)+'" aria-label="Add a note for '+nm+'" title="Add note">'+ICON.edit+'</button>':'')+'</div>'+
    ds.map(function(d,i){var v=markOf(d,p.id);return '<i class="rg-c k-'+v+(v==='U'?'':' s1-'+v)+(i<ds.length-5?' o9':' o5')+'" title="'+esc(fmtDate(d)+': '+STATUS[v])+'" aria-hidden="true">'+(v==='P'?ICON.check:v==='U'?'':MCODE[v])+'</i>';}).join('')+
    n2Marks(p)+'<span class="rg-p'+(r==null?' q':'')+'">'+(r==null?'–':Math.round(r)+'%')+'</span></li>';
}
function n2Rows(mem,ds,head){
  var a=n2Asked(), day=function(d){return '<b>'+(+d.slice(8))+'</b>'+MONTHS[+d.slice(5,7)-1].slice(0,3);};
  return (head?'<div class="rg-hd" aria-hidden="true"><span class="nm0">Name</span>'+ds.map(function(d,i){return '<span class="'+(i<ds.length-5?'o9':'o5')+'">'+day(d)+'</span>';}).join('')+'<span class="now"><b>'+(D===today()?'Today':DAYS_FULL[dowOf(D)])+'</b>'+(+D.slice(8))+' '+MONTHS[+D.slice(5,7)-1].slice(0,3)+'</span><span class="pc0">Year</span></div>':'')+
    '<ul class="rg-l">'+mem.map(function(p){return n2Row(p,ds,a);}).join('')+'</ul>';
}
/* the columns for past parades; none at all before the second parade of a year (repeat(0) is not allowed in CSS) */
function n2H(ds){var n=ds.length,r=function(k,w){return 'repeat('+k+','+w+'px)';};return n?' style="--hc:'+r(n,33)+';--hc5:'+r(Math.min(5,n),33)+';--hb:'+r(n,7)+'"':'';}
function n2Next(g,gs){var r=gs.filter(pageSees),k=r.indexOf(g);return r.slice(k+1).concat(r.slice(0,Math.max(k,0))).filter(function(x){return n2In(x).some(function(p){return markOf(D,p.id)==='U'&&canMark(p,D);});})[0]||'';}
function n2Undos(){return N2S.undo.filter(function(u){return u.d===D;});}
function n2Register(g,gs){
  if(!g) return '';
  var mem=n2In(g), c=countsOn(D,mem), ed=mem.some(function(p){return canMark(p,D);}), left=mem.filter(function(p){return markOf(D,p.id)==='U';}).length, nx=ed?n2Next(g,gs):'', ds=n2Past(), un=n2Undos().length, here=onP(c);
  var main=!ed?'':left?'<button type="button" class="btn primary" data-act="bulk" data-g="'+g+'" data-s="P">Mark the rest present</button>':nx?'<button type="button" class="btn primary" data-act="n2g" data-g="'+nx+'" data-next="1">Next: '+GROUP_LABEL[nx]+'</button>':'';
  var undo=function(cls,t){return '<button type="button" class="'+cls+'" data-act="n2undo" aria-label="Undo" title="Undo"'+(un?'':' disabled')+'>'+ICON.undo+(t?'Undo':'')+'</button>';};
  return '<section class="card rg board"'+n2H(ds)+' aria-label="'+GROUP_LABEL[g]+'"><div class="rg-top">'+(gs.length>1&&!n2Few(gs)?'<button type="button" class="rg-back" data-act="n2back" aria-label="Back">'+ICON.left+'</button>':'')+'<div class="grow"><h2>'+GROUP_LABEL[g]+'</h2><p class="rg-s">'+(!mem.length?'Nobody here yet':(left?(mem.length-left)+' of '+mem.length+' marked':'All marked')+(left<mem.length?', '+here+' here':''))+'</p></div>'+
      '<button class="netchip" type="button" data-act="netInfo" hidden></button>'+(ed?undo('ibtn hide','')+'<button type="button" class="ibtn more-b" data-act="n2more" data-g="'+g+'" aria-label="More for '+GROUP_LABEL[g]+'">'+ICON.more+'</button>'+main.replace('btn primary','btn primary hide'):'')+n2Strip(mem)+'</div>'+
    lockNote()+(mem.length?n2Rows(mem,ds,true)+'<div class="rg-k" aria-hidden="true">'+MARKS.filter(function(k){return k!=='E'||canLeave();}).map(function(k){return '<span><b>'+MCODE[k]+'</b>'+MSHORT[k]+'</span>';}).join('')+'</div>':'<p class="empty">No one posted here yet.</p>')+
    (ed&&!n2Wide()?'<div class="rg-foot">'+undo('btn','1')+(main||(gs.length>1&&!n2Few(gs)?'<button type="button" class="btn primary" data-act="n2back">Done</button>':''))+'</div>':'')+'</section>';
}
/* Searching: everyone whose name matches, from any group this login may mark, the marks right there. */
function n2Found(gs){
  var w=MKQ.toLowerCase().trim().split(/\s+/), ds=n2Past(), out='';
  gs.filter(pageSees).forEach(function(g){var l=n2In(g).filter(function(p){var hay=(p.name+' '+dispName(p)+' '+pfCn(p)).toLowerCase();return w.every(function(x){return hay.indexOf(x)>=0;});});
    if(l.length) out+='<section class="card rg board rg-hit"'+n2H(ds)+'><div class="rg-top"><h2>'+GROUP_LABEL[g]+'</h2></div>'+n2Rows(l,ds,false)+'</section>';});
  return (paradeStatus(D)==='off'?lockNote():'')+(out||'<section class="card"><p class="empty">No names match “'+esc(MKQ.trim())+'”.</p></section>');
}
function n2Body(g,gs,one){return mkFind()&&MKQ.trim()?n2Found(gs):n2Wide()||one?n2Register(g,gs):'';}
/* Typing in the search box redraws only the names, so the cursor and the phone's keyboard stay. */
function n2MkPaint(){var o=$('#mkOut',view);if(!o)return render();N2C={};var gs=n2Gs(), q=!!MKQ.trim();o.innerHTML=n2Body(n2Pick(gs),gs,!!$('.td.at-reg,.td.few',view));o.classList.toggle('on',q);$('.td',view).classList.toggle('finding',q);netPaint();}

/* What is waiting for this login. Each line opens its page; a leave request can be answered here. */
function n2Waiting(){
  var out=[], c=n2Counts(), go=function(ic,t,s,h){return '<li><a class="wl-b" href="#'+h+'"><span class="wl-i">'+ICON[ic]+'</span><span><b>'+t+'</b>'+(s?'<small>'+esc(s)+'</small>':'')+'</span></a></li>';};
  if(c.leave){
    var l=lvNewIds().map(lvGet).sort(function(a,b){return String((a.dates||[]).slice().sort()[0]).localeCompare(String((b.dates||[]).slice().sort()[0]));});
    l.slice(0,4).forEach(function(r){var p=lvWho(r),op=N2S.op===r.id,why=[LV_REASON[r.reason]||r.reason,r.note].filter(Boolean).join(' · ');
      out.push('<li class="'+(op?'op':'')+'"><button type="button" class="wl-b" data-act="n2op" data-id="'+esc(r.id)+'" aria-expanded="'+op+'"><span class="wl-i">'+ICON.leave+'</span><span><b>'+esc(p?stripRank(p.name):r.childName||'(no name)')+'</b><small>Leave, '+esc((r.dates||[]).slice().sort().map(function(d){return d===today()?'today':lvDay(d);}).join(', '))+'</small></span></button>'+
        (op?'<p class="why">“'+esc(why)+'”</p><div class="act2">'+(canEdit('leave')?'<button type="button" class="btn sm" data-act="lvDecline" data-id="'+esc(r.id)+'">Decline</button><button type="button" class="btn sm primary" data-act="lvApprove" data-id="'+esc(r.id)+'">Approve</button>':'<a class="btn sm" href="#leave">Open</a>')+'</div>':'')+'</li>');});
    if(l.length>4) out.push(go('leave',(l.length-4)+' more leave '+(l.length===5?'request':'requests'),'','leave'));
  }
  if(c.orders) out.push(go('orders',plural(c.orders,'new uniform order'),'','orders'));
  if(c.enquiries) out.push(go('enquiries',plural(c.enquiries,'new enquiry','new enquiries'),'','enquiries'));
  if(c.forms) out.push(go('forms',plural(c.forms,'new form response'),'','forms'));
  if(canEdit('duty')&&!dutyFilled(dutyOf(nextSat()))) out.push(go('duty','Duty roster',fmtDate(nextSat())+', not filled in','duty'));
  if(isOwner()){var b=bkAge();if(b==null||b>=BK_EVERY)out.push('<li class="'+(N2S.op==='bk'?'op':'')+'"><button type="button" class="wl-b" data-act="n2op" data-id="bk" aria-expanded="'+(N2S.op==='bk')+'"><span class="wl-i">'+ICON.dl+'</span><span><b>Backup</b><small>'+(b==null?'No backup yet':'Last one '+plural(b,'day')+' ago')+'</small></span></button>'+(N2S.op==='bk'?'<div class="act2"><button type="button" class="btn sm primary" data-act="bkRun">Back up to Google Drive</button></div>':'')+'</li>');}
  return {n:c.leave+c.orders+c.enquiries+c.forms,html:out.join('')};
}
function n2Side(){
  var html='', w=n2Waiting(), any=can('leave')||can('orders')||can('enquiries')||can('notices')||canEdit('duty');
  if(w.html||any) html+='<section class="card" id="n2Wait"><div class="card-h"><h2>Waiting for you</h2>'+(w.n?'<span class="n2-ct">'+w.n+'</span>':'')+'</div>'+(w.html?'<ul class="wl">'+w.html+'</ul>':'<p class="muted">Nothing left.</p>')+'</section>';
  if(canSee('duty')){var d=nextSat(), x=dutyOf(d), s=(x&&x.slots)||{}, mine=myDuties(d);
    if(dutyFilled(x)) html+='<section class="card"><div class="card-h"><h2>On duty</h2><a class="btn sm ghost" href="#duty">'+esc(d===today()?'Today':lvDay(d))+'</a></div><ul class="du">'+dutyTypes().filter(function(t){return (s[t.k]||[]).length;}).map(function(t){return '<li><span>'+esc(t.label)+'</span><b'+(mine.indexOf(t.label)>=0?' class="me"':'')+'>'+esc(s[t.k].join(', '))+'</b></li>';}).join('')+'</ul>'+(x.note?'<p class="small muted">'+esc(x.note)+'</p>':'')+'</section>';}
  if(canSee('command')){
    var state=paradeState(D), st=state.st, pd=ST.parades[D]||{}, acts='', run=canEdit('run');
    if(run&&st==='off') acts+='<button class="btn sm" data-act="cancelOff">Cancel parade off</button>';
    else if(run&&st==='dismissed') acts+='<button class="btn sm" data-act="reopen">Reopen parade</button>';
    else if(run){if(state.shut)acts+='<button class="btn sm primary" data-act="openMark">Open for marking</button>';else if(pd.opened&&!(isSat(D)&&openPassed(D)))acts+='<button class="btn sm" data-act="closeMark">Close marking</button>';acts+='<button class="btn sm" data-act="dismiss">Dismiss parade</button>';}
    if(liveOk()) acts+='<button class="btn sm" data-act="liveScr">Live screen</button>';
    if(canSee('report')) acts+='<button class="btn sm" data-act="excel" data-date="'+D+'">Download report</button>';
    var off=run&&st!=='off'?'<details class="td-off"'+(N2S.off?' open':'')+'><summary>Parade off</summary><div class="in"><input class="input" id="offReason" data-keep="off-'+D+'" placeholder="Public holiday, school holiday…" maxlength="120" aria-label="Reason for parade off"><button class="btn" data-act="setOff">Set this date off</button></div></details>':'';
    if(acts||off) html+='<section class="card"><div class="card-h"><h2>This parade</h2></div><div class="td-acts">'+acts+'</div>'+off+'</section>';
  }
  return html+installCard();
}
document.addEventListener('toggle',function(e){if(e.target.classList&&e.target.classList.contains('td-off'))N2S.off=e.target.open;},true);
function n2Low(all){
  if(!canSee('command')) return '';
  var ds=n2Dates().filter(function(d){return d<=D&&d.slice(0,4)===D.slice(0,4);}).slice(-8), t=zero();
  ds.forEach(function(d){var x=countsOn(d,all);for(var k in t)t[k]+=x[k];}); var r=rateOf(t);
  return '<div class="td-low"><section class="card"><div class="card-h"><div><h2>Attendance</h2>'+(ds.length?'<p class="card-s">Last '+plural(ds.length,'parade')+'</p>':'')+'</div>'+(r==null?'':'<b class="big num">'+fmtPct(r)+'</b>')+'</div>'+trendChart(ds,all)+'</section>'+
    (fullView()?'<section class="card"><div class="card-h"><h2>Squad award</h2></div>'+segHTML('award',[['parade','Parade'],['month','Month'],['all','All time']],AW).replace('class="seg"','class="seg seg-fill"')+awardHTML()+'</section>':'')+'</div>';
}
/* One person, beside the register on a computer and as a sheet on a phone. */
function n2Record(pid){
  var p=ST.people[pid]&&Object.assign({id:pid},ST.people[pid]); if(!p||!pageSees(groupOf(p))){N2S.rec='';return '';}
  var y=D.slice(0,4), a=pfAtt(pid,y,n2Dates()), l=a.list.filter(function(x){return x.s!=='U';}), rec=markRec(D,pid), memo=memoOf(rec), note=canMemo(p,D), row=0, st=N2S.had===pid?' st':'';
  for(var i=l.length-1;i>=0&&l[i].s==='A';i--) row++;
  var lv=can('leave')?lvNewIds().map(lvGet).filter(function(r){var w=lvWho(r);return w&&w.id===pid;}):[];
  N2S.had=pid;
  return '<div class="n2-veil'+st+'" data-act="n2shut"></div><section class="card rc'+st+'" role="'+(n2Wide()?'region':'dialog')+'" aria-label="'+esc(stripRank(p.name))+'"><header>'+avatar(p.name)+'<div><h2>'+esc(stripRank(p.name))+'</h2><p>'+esc([p.rank,GROUP_LABEL[groupOf(p)]].filter(Boolean).join(', '))+'</p></div><button type="button" class="icon-btn" data-act="n2shut" aria-label="Close">'+ICON.x+'</button></header>'+n2Marks(p)+
    (rec&&rec.s!=='U'?'<ul class="kv2">'+(rec.why?'<li><span>Reason</span><b>'+esc(rec.why)+'</b></li>':'')+(rec.byName?'<li><span>Marked by</span><b>'+esc([rec.byName,fmtClock(rec.at)].filter(Boolean).join(', '))+'</b></li>':'')+(memo?'<li><span>Note</span><b>'+esc(memo)+'</b></li>':'')+'</ul>':'')+
    (note?'<button type="button" class="btn sm" data-act="mkNote" data-p="'+esc(pid)+'">'+ICON.edit+(memo?'Change note':'Add note')+'</button>':'')+
    lv.map(function(r){return '<div class="box2"><p class="muted">Asked for leave</p><p><b>'+esc((r.dates||[]).slice().sort().map(lvDay).join(', '))+'</b></p><p>“'+esc([LV_REASON[r.reason]||r.reason,r.note].filter(Boolean).join(' · '))+'”</p>'+(canEdit('leave')?'<div class="act2"><button type="button" class="btn sm" data-act="lvDecline" data-id="'+esc(r.id)+'">Decline</button><button type="button" class="btn sm primary" data-act="lvApprove" data-id="'+esc(r.id)+'">Approve</button></div>':'')+'</div>';}).join('')+
    (l.length?'<h3>'+y+'</h3><div class="yr2">'+l.slice(-15).map(function(x){return '<div><i class="k-'+x.s+'" title="'+STATUS[x.s]+'">'+(x.s==='P'?ICON.check:MCODE[x.s])+'</i><span>'+(+x.d.slice(8))+' '+MONTHS[+x.d.slice(5,7)-1].slice(0,3)+'</span></div>';}).join('')+'</div><ul class="kv2"><li><span>Attendance</span><b>'+fmtPct(a.rate)+'</b></li><li><span>Came</span><b>'+onP(a.c)+' of '+l.length+'</b></li>'+(row>1?'<li><span>Absent in a row</span><b class="bad">'+row+'</b></li>':'')+'</ul>':'')+
    (pfOk(pid)&&canSee('person')?'<a class="btn" href="#person/'+esc(pid)+'">Open profile</a>':'')+'</section>';
}
function n2Today(){
  N2C={}; var gs=n2Gs(), g=n2Pick(gs), wide=n2Wide();
  if(!gs.length){view.innerHTML=head('Home','')+'<section class="card"><p class="empty">This login does not see any attendance group yet.'+(isOwner()?'':' Ask the Owner.')+'</p></section>'+dutyStrip();return;}
  var all=roll().filter(function(p){return gs.indexOf(groupOf(p))>=0;}), c=countsOn(D,all), st=n2State(), few=n2Few(gs), arg=!few&&gs.length>1&&ROUTE_ARG===g&&!!g;
  var one=!wide&&!!g&&(arg||gs.length===1), q=mkFind()&&MKQ.trim(), rec=N2S.rec?n2Record(N2S.rec):'', body=n2Body(g,gs,one||few), side=(wide&&rec)||n2Side();
  var find=mkFind()?'<div class="searchbox mk-find">'+ICON.search+'<input class="input" type="search" id="mkQ" data-input="mkQ" placeholder="Search a name…" aria-label="Search a name to mark" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" value="'+esc(MKQ)+'"></div>':'';
  var top='<div class="td-band"><header class="ph td-head"><div class="td-ti"><h1>'+DAYS_FULL[dowOf(D)]+' <span>'+(+D.slice(8))+' '+DP_MON[+D.slice(5,7)-1]+(D.slice(0,4)!==today().slice(0,4)?' '+D.slice(0,4):'')+'</span></h1><span class="td-st '+st[0]+'" id="n2St">'+st[1]+'</span>'+(D===today()?'':'<button class="btn sm" type="button" data-act="dateToday">Today</button>')+'</div><div class="td-tools">'+(wide?find:'')+
      '<div class="datebar"><button class="ibtn" type="button" data-act="datePrev" aria-label="Previous parade">'+ICON.left+'</button><input type="date" id="dateIn" data-on="setDate" value="'+D+'" aria-label="Parade date"><button class="ibtn" type="button" data-act="dateNext" aria-label="Next parade">'+ICON.right+'</button></div></div></header>'+
    '<section class="card td-sum" aria-label="'+(all.length-c.U)+' of '+all.length+' marked"><div class="td-ring">'+n2Ring(gs)+'<p><b>'+(all.length-c.U)+'</b><span>of '+all.length+'</span></p></div><ul class="td-tot">'+MARKS.map(function(k){return '<li class="s1-'+k+'"><span>'+MSHORT[k]+'</span><b>'+c[k]+'</b></li>';}).join('')+'</ul></section></div>';
  var cards='<ul class="td-gl" style="--k:'+Math.max(gs.length,4)+';--g:'+gs.length+'">'+gs.map(function(x){return n2Card(x,g,few);}).join('')+'</ul>';
  var out='<div class="mk-out td-reg'+(q?' on':'')+'" id="mkOut">'+body+'</div>', low=n2Low(all);
  view.innerHTML='<div class="td'+(one?' at-reg':'')+(few?' few':'')+(arg&&one?' one':'')+(side?'':' nos')+(q?' finding':'')+'">'+
    (arg&&one?'<header class="ph sr"><h1>'+GROUP_LABEL[g]+', '+esc(fmtLong(D))+'</h1></header><div class="td-sheet">'+out+'</div>'
      :top+'<div class="td-sheet">'+(wide?'':find)+(one?out+(side?'<aside class="td-side low">'+side+'</aside>':''):wide||few?cards+out+(side?'<aside class="td-side">'+side+'</aside>':'')+low:out+cards+(side?'<aside class="td-side">'+side+'</aside>':'')+low)+'</div>')+
    (wide||!rec?'':rec)+'</div>';
  N2S.hit='';
}
/* the pill follows the clock: open at 1 pm, dismissed at 5 pm */
setInterval(function(){var p=ready&&ME&&n2IsToday()&&$('#n2St',view);if(p&&p.textContent!==n2State()[1])scheduleRender();},20000);

ACT.n2g=function(b){
  var g=b.dataset.g; MKQ='';
  if(!n2Wide()&&!n2Few(n2Gs())){if(b.dataset.next)location.replace('#'+currentPage+'/'+g);else{N2S.list=true;location.hash='#'+currentPage+'/'+g;}return;}
  N2S.g=g; N2S.rec=''; if(ROUTE_ARG){history.replaceState(null,'','#'+currentPage);ROUTE_ARG='';} render();
  /* on a phone: bring the cards to the top, so the names have the screen */
  var c=n2Wide()?null:$('.td.few .td-gl',view); if(c){var y=c.getBoundingClientRect().top+window.scrollY-$('.mtop').offsetHeight-14;if(y>window.scrollY)window.scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});}
};
ACT.n2back=function(){if(N2S.list){N2S.list=false;history.back();}else location.replace('#'+currentPage);};
ACT.n2rec=function(b){var pid=b.dataset.p;N2S.rec=N2S.rec===pid?'':pid;N2S.had='';render();var x=$('.rc [data-act=n2shut]',view);if(x&&!n2Wide())x.focus({preventScroll:true});};
ACT.n2shut=function(){var pid=N2S.rec;N2S.rec='';N2S.had='';render();var x=$('.rg-n[data-p="'+pid+'"]',view);if(x)x.focus({preventScroll:true});};
ACT.n2op=function(b){N2S.op=N2S.op===b.dataset.id?'':b.dataset.id;render();};
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&N2S.rec&&n2IsToday()&&!document.querySelector('.modal-wrap')&&!DP&&!LSC.el){e.preventDefault();ACT.n2shut();}});
ACT.n2more=function(b){
  var g=b.dataset.g, mem=inGroup(g), left=mem.filter(function(p){return markOf(D,p.id)==='U';}).length, done=mem.length-left;
  openModal({title:GROUP_LABEL[g],keepActions:true,html:'<div class="n2-more"><section><button type="button" data-m="A" style="border-top:0"'+(left?'':' disabled')+'><span>Mark the rest absent</span><span class="muted">'+left+'</span></button><button type="button" data-m="U"'+(done?'':' disabled')+'><span>Clear all marks</span><span class="muted">'+done+'</span></button></section></div>',actions:[{label:'Close',value:'close'}]})
    .then(function(v){if(v==='A')ACT.bulk({dataset:{g:g,s:'A'}});else if(v==='U')ACT.revoke({dataset:{g:g}});});
};
/* Undo: what each person's mark was before the last press. Left alone if someone else has changed it since. */
function n2Did(list){
  if(!n2On()||!list.length) return;
  N2S.undo.push({d:list[0].date,l:list.map(function(e){return {pid:e.pid,to:e.s,was:clone(markRec(e.date,e.pid))};})}); if(N2S.undo.length>40) N2S.undo.shift();
  N2S.hit=list.length===1?list[0].pid+list[0].s:'';
}
ACT.n2undo=function(){
  var u=n2Undos().pop(); if(!u) return; N2S.undo.splice(N2S.undo.lastIndexOf(u),1);
  var l=u.l.filter(function(e){var p=ST.people[e.pid];return p&&markOf(u.d,e.pid)===e.to&&canMark(Object.assign({id:e.pid},p),u.d)&&(canLeave()||!(heldMark(e.was)||heldMark(markRec(u.d,e.pid))));});
  if(!l.length){toast('Changed since, so it stays.');render();return;}
  writeMarks(l.map(function(e){var w=e.was||{},o={date:u.d,pid:e.pid,s:w.s||'U'};if(w.leave){o.leave=w.leave;o.why=w.why;}if(w.lk)o.lk=true;if(memoOf(w))o.memo=memoOf(w);return o;})).then(function(){toast(l.length===1?'Undone':'Undone for '+l.length);render();},function(e){toast(e.message);});
};

/* ---------- Year sheet: every Saturday of half a year, one line for each person ---------- */
/* For logins with the Reports permission only; someone who only marks a squad does not get it. */
function n2SheetGs(){return can('reports')?N2G.filter(function(g){return sees(g)&&inGroup(g).length;}):[];}
function n2Years(){var l=[today().slice(0,4)];n2Dates().forEach(function(d){var y=d.slice(0,4);if(l.indexOf(y)<0)l.push(y);});return l.sort();}
function n2Sheet(){
  N2C={}; var gs=n2SheetGs(), ys=n2Years(), t=today(); if(ys.indexOf(N2S.y)<0) N2S.y=ys.indexOf(D.slice(0,4))>=0?D.slice(0,4):t.slice(0,4);
  var y=N2S.y, yd=n2Dates().filter(function(x){return x.slice(0,4)===y;}), h=N2S.half==null?(y===t.slice(0,4)&&t.slice(5,7)<'07'?0:1):N2S.half, from=y+(h?'-07-01':'-01-01'), to=y+(h?'-12-31':'-06-30'), set={}, d=addDays(from,(6-dowOf(from)+7)%7);
  for(;d<=to;d=addDays(d,7)) set[d]=1;
  Object.keys(ST.parades).forEach(function(x){if(x>=from&&x<=to&&!emptyParade(x))set[x]=1;});
  var ds=Object.keys(set).sort(), show=N2S.sg!=='all'&&gs.indexOf(N2S.sg)>=0?[N2S.sg]:gs, prof=canSee('person'), i=ys.indexOf(y), off={}, day={};
  ds.forEach(function(x){off[x]=paradeStatus(x)==='off';day[x]=esc(fmtDate(x))+': ';}); var cl=function(x){return off[x]?'no':x===t?'now':'';};
  view.innerHTML=head('Year sheet','',(canSee('report')&&n2Dates().length?'<button class="btn" data-act="excelMany">'+ICON.dl+'Download Excel</button>':''))+
    '<div class="ys-t"><div class="seg" role="group" aria-label="Group">'+[['all','Everyone']].concat(gs.map(function(g){return [g,GROUP_LABEL[g]];})).map(function(o){return '<button type="button" data-act="n2sg" data-v="'+o[0]+'" aria-pressed="'+(o[0]===(show.length===1&&gs.length>1?show[0]:'all'))+'">'+o[1]+'</button>';}).join('')+'</div>'+
      '<div class="ys-y"><button type="button" class="ibtn" data-act="n2y" data-v="'+(ys[i-1]||'')+'" aria-label="Year before"'+(ys[i-1]?'':' disabled')+'>'+ICON.left+'</button><span>'+y+'</span><button type="button" class="ibtn" data-act="n2y" data-v="'+(ys[i+1]||'')+'" aria-label="Year after"'+(ys[i+1]?'':' disabled')+'>'+ICON.right+'</button>'+segHTML('n2half',[['0','Jan to Jun'],['1','Jul to Dec']],String(h))+'</div></div>'+
    '<section class="card ys-w"><div class="ys-s" tabindex="0" role="region" aria-label="Year sheet"><table class="ys"><thead><tr><th class="n" scope="col">Name</th><th class="tt" scope="col">Year</th>'+ds.map(function(x){var o=off[x];return '<th scope="col" class="'+cl(x)+'" title="'+esc(fmtLong(x)+(o?': '+((ST.parades[x]||{}).reason||'parade off'):''))+'"><b>'+(+x.slice(8))+'</b>'+MONTHS[+x.slice(5,7)-1].slice(0,3)+'</th>';}).join('')+MARKS.map(function(k){return '<th class="tt" scope="col" title="'+STATUS[k]+', whole year"><b>'+MCODE[k]+'</b></th>';}).join('')+'</tr></thead><tbody>'+
      show.map(function(g){return (show.length>1?'<tr class="g"><td class="n">'+GROUP_LABEL[g]+'</td><td colspan="'+(ds.length+1+MARKS.length)+'"></td></tr>':'')+n2In(g).map(function(p){var a=pfAtt(p.id,y,yd), nm=esc(stripRank(p.name));
        return '<tr><td class="n">'+(prof?'<a href="#person/'+esc(p.id)+'">'+nm+'</a>':nm)+'</td><td class="tt">'+(a.rate==null?'–':Math.round(a.rate)+'%')+'</td>'+ds.map(function(x){var v=off[x]?'U':markOf(x,p.id);return '<td class="'+cl(x)+'">'+(v==='U'?'':'<i class="ys-c k-'+v+'" title="'+day[x]+STATUS[v]+'"><span class="sr">'+STATUS[v]+'</span><span aria-hidden="true">'+(v==='P'?ICON.check:MCODE[v])+'</span></i>')+'</td>';}).join('')+MARKS.map(function(k){return '<td class="tt'+(a.c[k]?'':' z')+'">'+(a.c[k]||'·')+'</td>';}).join('')+'</tr>';}).join('');}).join('')+
    '</tbody></table></div></section>';
  /* open at the newest parade when the half year does not fit */
  var s=$('.ys-s',view), last=ds.filter(function(x){return x<=t;}).length; if(s&&N2S.sx!=null&&N2S.sk===y+h) s.scrollLeft=N2S.sx; else if(s&&last){var th=$$('thead th',s)[last+1];if(th)s.scrollLeft=Math.max(0,th.offsetLeft+th.offsetWidth-s.clientWidth+60);}
  N2S.sk=y+h; if(s){if(N2S.sy)s.scrollTop=N2S.sy;s.addEventListener('scroll',function(){N2S.sx=s.scrollLeft;N2S.sy=s.scrollTop;},{passive:true});}
}
ACT.n2sg=function(b){N2S.sg=b.dataset.v;N2S.sy=0;render();};
ACT.n2y=function(b){N2S.y=b.dataset.v;N2S.sx=null;render();};
ACT.n2half=function(b){N2S.half=+b.dataset.v;N2S.sx=null;render();};
