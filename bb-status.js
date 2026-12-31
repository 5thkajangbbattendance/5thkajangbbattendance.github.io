/* Website status, on every public page (build.js puts this in <head>, before anything else loads).
   1. Closed: the Owner closes the website in Parade HQ (Website page). Visitors see the Owner's notice instead of the page.
   2. Trouble: the page's own files or the database cannot be reached. Visitors see "having trouble" with Try again, not a half-working page.
   The switch is read straight from the database's web address (config/status), so it works even when the Firebase files do not load.
   If the switch cannot be read because it does not exist or its rule is not published yet, the website is open. */
(function(){
'use strict';
var C=window.BB_FIREBASE_CONFIG, R=window.BB_ROOT||'', HOME=!window.BB_ROOT, SAVED='bb-site-status', DEMO='bb5kj-parade-demo-v3';
var LIVE=window.BB_LIVE=!!(C&&C.apiKey&&C.apiKey.indexOf('PASTE')<0);
var box=null, showing='', passed=false, last=0, doc=document.documentElement;
function get(s,k){try{return window[s].getItem(k);}catch(e){return null;}}
function put(s,k,v){try{if(v==null)window[s].removeItem(k);else window[s].setItem(k,v);}catch(e){}}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function parse(s){try{return JSON.parse(s);}catch(e){return null;}}

/* ---------- read the switch ---------- */
function read(){
  if(!LIVE) return Promise.resolve((parse(get('localStorage',DEMO))||{})['config/status']||null);
  var base=C.emulatorHost?'http://'+C.emulatorHost+':8080':'https://firestore.googleapis.com';
  return fetch(base+'/v1/projects/'+C.projectId+'/databases/(default)/documents/config/status?key='+encodeURIComponent(C.apiKey),{cache:'no-store'}).then(function(r){
    if(r.status===429||r.status>=500) throw new Error('busy');
    if(!r.ok) return null;
    return r.json().then(function(d){var o={},f=d.fields||{};Object.keys(f).forEach(function(k){o[k]='booleanValue' in f[k]?f[k].booleanValue:f[k].stringValue;});return o;});
  });
}

/* ---------- the screen ---------- */
var CSS='#bbst{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#142B57;color:#fff;display:grid;place-items:center;padding:max(24px,env(safe-area-inset-top)) 20px max(24px,env(safe-area-inset-bottom));font:17px/1.6 "Atkinson Hyperlegible Next","Atkinson Hyperlegible",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color-scheme:dark}'+
  '#bbst .in{width:100%;max-width:540px;min-width:0;text-align:center;display:grid;gap:14px;justify-items:center;overflow-wrap:anywhere}'+
  '#bbst img{width:84px;height:84px;padding:8px;border-radius:20px;background:#fff;object-fit:contain;margin-bottom:6px}'+
  '#bbst h1{margin:0;color:#fff;font:600 clamp(1.7rem,6.5vw,2.5rem)/1.15 "Lexend",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-wrap:balance}#bbst h1:focus{outline:none}'+
  '#bbst p{margin:0;color:#D5DFF2;white-space:pre-line}#bbst .bk{color:#fff;font-weight:700}#bbst .bk span{color:#F0B545}'+
  '#bbst .ac{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:10px}'+
  '#bbst .ac a,#bbst .ac button{min-height:48px;padding:0 22px;border-radius:10px;border:1px solid #fff;background:#fff;color:#142B57;font-family:inherit;font-size:1rem;font-weight:600;line-height:1.2;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer}'+
  '#bbst .ac .gh{background:transparent;color:#fff;border-color:rgba(255,255,255,.5)}'+
  '#bbst .st{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;color:#C9D6EE;font-size:.95rem;text-underline-offset:3px}#bbst a:focus-visible,#bbst button:focus-visible,#bbpk:focus-visible{outline:3px solid #F0B545;outline-offset:3px}'+
  'html.bbst-on,html.bbst-on body{overflow:hidden!important}'+
  '#bbpk{position:fixed;left:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:2147482000;min-height:44px;padding:0 16px;border-radius:22px;border:1px solid #fff;background:#142B57;color:#fff;font:600 15px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 8px 24px -8px rgba(0,0,0,.6)}'+
  '@media print{#bbpk{display:none}}';
function css(){if(document.getElementById('bbst-css'))return;var s=document.createElement('style');s.id='bbst-css';s.textContent=CSS;(document.head||doc).appendChild(s);}
function hold(on){doc.classList.toggle('bbst-on',on);if(document.body)document.body.inert=on;}
function show(kind,title,text,extra){
  var html='<div class="in"><img src="'+R+'bb-crest.png" alt="" width="84" height="84"><h1 tabindex="-1">'+esc(title)+'</h1>'+(text?'<p>'+esc(text)+'</p>':'')+extra+'<a class="st" href="'+R+'attendance/">Staff sign in</a></div>';
  if(box&&box._h===html) return;
  css(); if(!box){box=document.createElement('div');box.id='bbst';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Website notice');doc.appendChild(box);}
  box.innerHTML=html; box._h=html; showing=kind; hold(true);
  var h=box.querySelector('h1'); if(h) h.focus({preventScroll:true});
}
function hide(){if(box){box.remove();box=null;}showing='';hold(false);}

/* ---------- closed by the Owner ---------- */
/* "Back by" is written as Malaysia time: 2027-01-03 or 2027-01-03T17:00. Once it has passed it is no longer shown. */
function backBy(u){
  var m=/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/.exec(u||''); if(!m) return '';
  if(Date.now()>Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T'+(m[4]?m[4]+':'+m[5]+':00':'23:59:59')+'+08:00')) return '';
  var d=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(+m[1],m[2]-1,+m[3]))), h=+m[4];
  return d+(m[4]?', '+(h%12||12)+':'+m[5]+(h<12?' am':' pm'):'');
}
function closed(s){
  if(get('sessionStorage','bb-peek')==='1'){if(showing==='closed')hide();pill();return;}
  var b=backBy(s.until), tel=String(s.phone||'').replace(/\D/g,'').replace(/^0/,'60');
  show('closed',s.title||'The website is closed for now',s.text,(b?'<p class="bk">Back by <span>'+esc(b)+'</span></p>':'')+(tel.length>8?'<div class="ac"><a href="https://wa.me/'+tel+'" target="_blank" rel="noopener">WhatsApp an officer</a></div>':''));
}
/* The Owner looking at the website while it is closed (View website in Parade HQ). */
function pill(){
  if(document.getElementById('bbpk')||!document.body) return; css();
  var b=document.createElement('button'); b.id='bbpk'; b.type='button'; b.textContent='Closed to visitors · See the notice';
  b.addEventListener('click',function(){put('sessionStorage','bb-peek',null);b.remove();check();}); document.body.appendChild(b);
}
function apply(s){
  var on=!!(s&&s.on===true); put('localStorage',SAVED,on?JSON.stringify(s):null);
  if(on){closed(s);return;}
  put('sessionStorage','bb-peek',null); var p=document.getElementById('bbpk'); if(p) p.remove();
  if(showing==='closed') hide();
}

/* ---------- trouble ---------- */
function trouble(kind){
  if(showing==='closed'||showing===kind||passed) return;
  var off=navigator.onLine===false;
  show(kind,off?'You are offline':kind==='slow'?'This is taking a while':'The website is having trouble',off?'Check your internet connection, then try again.':kind==='slow'?'The connection is slow. You can wait, or try again.':'It could not load properly just now. Please try again in a few minutes.',
    '<div class="ac"><button type="button" data-bb="again">Try again</button>'+(HOME&&kind!=='slow'?'<button type="button" class="gh" data-bb="open">Open it anyway</button>':'')+'</div>');
}
doc.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-bb]');if(!b)return;if(b.dataset.bb==='again')location.reload();else{passed=true;hide();}});
window.addEventListener('online',function(){if(showing==='files'||showing==='data')location.reload();});
/* The Firebase files this page asked for that did not arrive. */
function missing(){return LIVE&&['app','firestore','auth'].some(function(n){return document.querySelector('script[src*="firebase-'+n+'-compat"]')&&!(window.firebase&&(n==='app'||window.firebase[n]));});}

/* A later look. If it fails, what is on the screen stays. */
function check(){
  last=Date.now();
  read().then(function(s){if(showing==='data')location.reload();else apply(s);},function(){});
}
/* First look: a second failure in a row means the database cannot be reached. */
function first(){
  last=Date.now();
  read().then(apply,function(){setTimeout(function(){read().then(apply,function(){trouble('data');});},2500);});
}
if(/[?&]peek=1\b/.test(location.search)) put('sessionStorage','bb-peek','1');
var was=parse(get('localStorage',SAVED)); if(LIVE&&was&&was.on===true) closed(was);   /* still closed since the last visit: no flash of the page */
first();
var slow=setTimeout(function(){if(document.readyState==='loading')trouble('slow');},15000);
document.addEventListener('DOMContentLoaded',function(){
  clearTimeout(slow); if(showing==='slow') hide(); if(showing) hold(true);
  if(missing()) trouble('files');
  if(get('sessionStorage','bb-peek')==='1') check();
});
/* While a notice is up, look again every 2 minutes so the page opens by itself; an open page looks again when someone comes back to it. */
setInterval(function(){if(!document.hidden&&(showing==='closed'||showing==='data'))check();},120000);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-last>(showing?10000:120000))check();});
window.addEventListener('storage',function(e){if(!LIVE&&e.key===DEMO)check();});
})();
