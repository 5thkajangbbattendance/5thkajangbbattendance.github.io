/* Year in Review: one year as a picture to share, for the whole company or for one member.
   build.js puts this file into Parade HQ (app.html) and the member page (me.html) where they have the comment BB-REVIEW, so both
   count and draw the same way. The picture is drawn in the browser; nothing is uploaded.
     BBReview.member(o)   one member's year, counted from their marks, service hours and badges
     BBReview.badges(l,y) the badges earned in a year
     BBReview.open(o)     the pop-up: year, colour, shape, Share and Save */
(function(){
'use strict';
var LOOKS=[
  {id:'navy',name:'Navy',bg:'#12295A',ink:'#FFFFFF',sub:'#B9C7E6',hi:'#F4B63F',line:'#2C4681',off:'#3A558F'},
  {id:'red',name:'Red',bg:'#8C1D2B',ink:'#FFFFFF',sub:'#F1C3C5',hi:'#FFCB6B',line:'#A9404C',off:'#B85661'},
  {id:'green',name:'Green',bg:'#0C4F3E',ink:'#FFFFFF',sub:'#B2D8CB',hi:'#F6C85A',line:'#24705C',off:'#34826D'},
  {id:'gold',name:'Gold',bg:'#F2B53D',ink:'#14264F',sub:'#4C4320',hi:'#9B1B2C',line:'#D69A22',off:'#D0941C'},
  {id:'light',name:'Light',bg:'#F4F6FA',ink:'#14264F',sub:'#51607E',hi:'#B3202F',line:'#D3DAE7',off:'#C3CCDD'},
  {id:'night',name:'Black',bg:'#111318',ink:'#FFFFFF',sub:'#AEB5C2',hi:'#5FC9E8',line:'#2C313C',off:'#3B424F'}
];
var SHAPES=[['story','Story',1080,1920],['post','Post',1080,1350]];
var HEAD='"Lexend",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', BODY='"Atkinson Hyperlegible Next","Atkinson Hyperlegible",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
var r2=function(n){return Math.round(n*100)/100;}, r1=function(n){return Math.round(n*10)/10;};
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}

/* ---------- counting ---------- */
/* Badges earned in a year. Each One Year Service date is a badge of its own; any other badge counts once in a year, and Basic and
   Advanced of the same badge count in the years they were earned. A badge with no date belongs to no year.
   list: [{name, st, dates:[...], basic:'date of Basic, for an Advanced badge'}] */
function badges(list,y){
  var out=[], is=function(d){return String(d||'').slice(0,4)===y;};
  (list||[]).forEach(function(b){
    var ds=(b.dates||[]).filter(is);
    if(/one year service/i.test(b.name||'')){if(ds.length)out.push({name:b.name,n:ds.length});return;}
    if(ds.length) out.push({name:b.name+(b.st?' · '+b.st:''),n:1}); else if(is(b.basic)) out.push({name:b.name+' · Basic',n:1});
  });
  return out;
}
/* o: {year, name, line, marks:[{d,s}] in date order (marked parades only), points, hours:[{d,h}], hoursAll, badges:[...], badgesAll}.
   hours, badges: leave out when the login may not see them. */
function member(o){
  var c={P:0,L:0,H:0,E:0,A:0}, run=0, best=0, pts=0;
  o.marks.forEach(function(m){c[m.s]++;pts+=o.points[m.s]||0;if(m.s==='P'||m.s==='L'||m.s==='H'){run++;if(run>best)best=run;}else run=0;});
  var on=c.P+c.L+c.H, n=o.marks.length, t=[];
  if(n) t.push([r1(pts/n*100)+'%','attendance']);
  if(best>1) t.push([String(best),best===n?'parades, never missed one':'parades in a row']);
  if(o.hours){var h=r2(o.hours.reduce(function(a,x){return a+(String(x.d||'').slice(0,4)===o.year?x.h:0);},0)),all=r2(o.hoursAll||0);
    if(h) t.push([String(h),h===1?'service hour':'service hours']); else if(all) t.push([String(all),'service hours in total']);}
  var got=o.badges?badges(o.badges,o.year):[], nb=got.reduce(function(a,x){return a+x.n;},0);
  if(nb) t.push([String(nb),nb===1?'badge earned':'badges earned']); else if(o.badgesAll) t.push([String(o.badgesAll),o.badgesAll===1?'badge in total':'badges in total']);
  return {year:o.year,name:o.name,line:o.line,hero:String(on),heroOf:on===1?'parade':'parades',heroSub:n?'out of '+n:'',dots:o.marks.map(function(m){return m.s==='P'||m.s==='L'||m.s==='H'?1:0;}),tiles:t,
    list:got.map(function(x){return x.name+(x.n>1?' ×'+x.n:'');})};
}

/* ---------- drawing ---------- */
var crestP={};
function crest(src){return crestP[src]=crestP[src]||new Promise(function(ok){var i=new Image();i.onload=function(){ok(i);};i.onerror=function(){ok(null);};i.src=src;});}
function fonts(){
  if(!document.fonts||!document.fonts.load) return Promise.resolve();
  var all=Promise.all(['700 80px Lexend','600 80px Lexend','400 30px "Atkinson Hyperlegible Next"','700 30px "Atkinson Hyperlegible Next"'].map(function(f){return document.fonts.load(f,'2026 Year');})).catch(function(){});
  return Promise.race([all,new Promise(function(r){setTimeout(r,2500);})]);   /* no signal: use the phone's own font */
}
function draw(cv,d,look,shape){
  var L=LOOKS.filter(function(x){return x.id===look;})[0]||LOOKS[0], S=SHAPES.filter(function(x){return x[0]===shape;})[0]||SHAPES[0], W=S[2], H=S[3], story=S[0]==='story';
  cv.width=W; cv.height=H; var g=cv.getContext('2d'), X=88, CW=W-X*2;
  var font=function(w,px,f){g.font=w+' '+px+'px '+(f||HEAD);};
  /* the biggest size, up to px, at which the text fits in w */
  var fit=function(t,weight,px,w,f){font(weight,px,f);var m=g.measureText(t).width;if(m>w){px=Math.floor(px*w/m);font(weight,px,f);}return px;};
  var cut=function(t,w){if(g.measureText(t).width<=w)return t;while(t.length>1&&g.measureText(t+'…').width>w)t=t.slice(0,-1);return t.trim()+'…';};
  var text=function(t,x,y,col){g.fillStyle=col;g.fillText(t,x,y);};
  var big=function(t,x,y,col){text(t,x+(g.measureText(t).actualBoundingBoxLeft||0),y,col);};   /* the left edge of the letter itself sits on the margin */
  g.textBaseline='alphabetic'; g.fillStyle=L.bg; g.fillRect(0,0,W,H);

  /* each block: its height, and how to draw it from its top edge */
  var B=[];
  B.push({h:96,f:function(y){
    g.fillStyle='#fff';g.beginPath();g.arc(X+48,y+48,48,0,Math.PI*2);g.fill();
    if(d.crestImg){g.save();g.beginPath();g.arc(X+48,y+48,44,0,Math.PI*2);g.clip();g.drawImage(d.crestImg,107,57,111,135,X+48-32,y+48-39,64,77.8);g.restore();}   /* the anchor, without the wreath and wording around it */
    font(600,34);text('The 5th Kajang',X+120,y+42,L.ink);font(400,31,BODY);text('Boys’ Brigade Company',X+120,y+80,L.sub);
  }});
  if(story){
    var yp=d.name?272:366, yt=d.name?66:86; B.push({h:yp*.72+40+yt*.74,gap:1.3,f:function(y){var px=fit(d.year,700,yp,CW);big(d.year,X,y+px*.72,L.hi);font(600,yt);big('Year in Review',X,y+this.h,L.ink);}});
  }else{
    B.push({h:d.name?124:156,gap:1.2,f:function(y){var px=d.name?170:214;font(700,px);big(d.year,X,y+this.h,L.hi);var yw=g.measureText(d.year).width;font(600,d.name?50:62);
      text('Year in',X+yw+18,y+this.h-(d.name?62:78),L.ink);text('Review',X+yw+18,y+this.h,L.ink);}});
  }
  if(d.name) B.push({h:story?124:108,f:function(y){var px=fit(d.name,700,story?76:66,CW);big(d.name,X,y+(story?60:52),L.ink);if(d.line){font(400,story?38:35,BODY);text(cut(d.line,CW),X,y+this.h-4,L.sub);}}});

  /* the big number with its strip: one bar for each parade (company) or one dot for each parade (member) */
  var heroPx=story?(d.name?166:176):150, heroH=heroPx*.74, strip=story?180:138, per=13, gap=14, dia, rows, n;
  if(d.dots&&d.dots.length){n=d.dots.length;per=n<=10?10:n<=13?13:n<=26?13:n<=36?18:n<=54?18:27;gap=per>18?10:per>13?14:20;dia=Math.min((CW-gap*(per-1))/per,story?58:50);rows=Math.ceil(n/per);strip=rows*dia+(rows-1)*gap;}
  else if(!d.bars||d.bars.length<2) strip=0;
  B.push({h:heroH+(strip?(story?52:40)+strip:0)+(d.best?(story?58:50):0),gap:1.1,f:function(y){
    font(700,heroPx);big(d.hero,X,y+heroH,L.ink);var nx=X+g.measureText(d.hero).width+22;
    font(600,story?56:46);text(d.heroOf,nx,y+heroH-(d.heroSub?(story?58:50):0),L.ink);if(d.heroSub){font(400,story?40:36,BODY);text(d.heroSub,nx,y+heroH-2,L.sub);}
    var sy=y+heroH+(story?52:40);
    if(d.dots&&d.dots.length) d.dots.forEach(function(on,i){var cx=X+dia/2+(i%per)*(dia+gap),cy=sy+dia/2+Math.floor(i/per)*(dia+gap);g.beginPath();g.arc(cx,cy,on?dia/2:dia/2-2.5,0,Math.PI*2);if(on){g.fillStyle=L.hi;g.fill();}else{g.lineWidth=5;g.strokeStyle=L.off;g.stroke();}});
    else if(strip){
      var bn=d.bars.length, bg=bn>40?6:bn>24?8:12, bw=Math.min((CW-bg*(bn-1))/bn,64);
      d.bars.forEach(function(v,i){var h=Math.max(6,strip*Math.min(100,v)/100),x=X+i*(bw+bg),r=Math.min(bw/2,8);g.fillStyle=i===d.bestI?L.hi:L.off;g.beginPath();
        g.moveTo(x,sy+strip);g.lineTo(x,sy+strip-h+r);g.quadraticCurveTo(x,sy+strip-h,x+r,sy+strip-h);g.lineTo(x+bw-r,sy+strip-h);g.quadraticCurveTo(x+bw,sy+strip-h,x+bw,sy+strip-h+r);g.lineTo(x+bw,sy+strip);g.closePath();g.fill();});
      if(d.best){font(400,story?36:33,BODY);g.fillStyle=L.hi;g.beginPath();g.arc(X+9,sy+strip+(story?46:39),9,0,Math.PI*2);g.fill();text(d.best,X+32,sy+strip+(story?58:50),L.sub);}
    }
  }});

  /* figures, two across */
  var T=d.tiles.slice(0,story&&d.tiles.length>5?6:4), th=story?150:126, tr=Math.ceil(T.length/2);
  if(T.length) B.push({h:tr*th-(story?6:4),gap:1.1,f:function(y){
    T.forEach(function(t,i){var wide=T.length%2===1&&i===T.length-1, x=X+(i%2)*(CW/2+20), w=wide?CW:CW/2-20, ty=y+Math.floor(i/2)*th;
      g.fillStyle=L.line;g.fillRect(x,ty,w,3);
      fit(t[0],700,story?74:62,w);big(t[0],x,ty+(story?82:68),L.ink);font(400,story?34:31,BODY);text(cut(t[1],w),x,ty+(story?126:106),L.sub);});
  }});
  if(story&&d.list&&d.list.length) B.push({h:Math.min(d.list.length,3)*48-10,gap:.8,f:function(y){
    font(400,36,BODY);var show=d.list.length>3?d.list.slice(0,2).concat('and '+(d.list.length-2)+' more'):d.list;
    show.forEach(function(t,i){var cy=y+i*48+18;g.fillStyle=L.hi;g.beginPath();g.arc(X+9,cy,9,0,Math.PI*2);g.fill();text(cut(t,CW-32),X+32,y+i*48+30,L.ink);});
  }});
  B.push({h:30,foot:1,f:function(y){font(600,30);text('Sure & Stedfast',X,y+28,L.sub);}});

  /* spread the blocks down the picture: a story keeps clear of the app's own buttons at the top and bottom */
  var top=story?160:80, bot=story?140:76, sum=0, gaps=0;
  B.forEach(function(b,i){sum+=b.h;if(i)gaps+=b.gap||1;});
  var unit=(H-top-bot-sum)/gaps, y=top;
  B.forEach(function(b,i){if(i)y+=unit*(b.gap||1);b.f(y);y+=b.h;});
  return {unit:unit};
}
function label(d){return (d.name?d.name+', ':'')+d.year+' Year in Review: '+d.hero+' '+d.heroOf+(d.heroSub?' '+d.heroSub:'')+d.tiles.map(function(t){return ', '+t[0]+' '+t[1];}).join('')+'.';}

/* ---------- the pop-up ---------- */
var CSS='.yrv{position:fixed;inset:0;z-index:var(--z-modal,60);background:rgba(10,18,36,.55);display:flex;align-items:flex-end;justify-content:center}'+
'.yrv-b{background:var(--surface);color:var(--ink);width:100%;max-width:880px;height:96vh;height:calc(100dvh - 16px);display:grid;grid-template:"h" auto "p" minmax(0,1fr) "c" auto "f" auto/minmax(0,1fr);border-radius:16px 16px 0 0;box-shadow:var(--shadow-lg);padding-bottom:env(safe-area-inset-bottom,0px);outline:none}'+
'.yrv-h{grid-area:h;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 10px 10px 18px;border-bottom:1px solid var(--line)}.yrv-h h2{font-size:1.1rem;margin:0}'+
'.yrv-x{width:44px;height:44px;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer;display:grid;place-items:center;padding:0}.yrv-x:hover{background:var(--surface-2)}.yrv-x svg{width:20px;height:20px}'+
'.yrv-p{grid-area:p;min-height:0;padding:14px;display:grid;place-items:center;background:var(--surface-2);position:relative}.yrv-p img{max-width:100%;max-height:100%;width:auto;height:auto;border-radius:10px;box-shadow:0 10px 30px -12px rgba(10,18,36,.55);display:block;min-height:0}.yrv-pi{position:absolute;inset:14px;display:grid;place-items:center}'+
'.yrv-c{grid-area:c;padding:12px 18px 4px;display:flex;flex-direction:column;gap:12px}.yrv-r{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;flex-wrap:wrap}'+
'.yrv-l{display:flex;gap:6px;flex-wrap:wrap}.yrv-l button{width:40px;height:40px;border-radius:50%;border:0;padding:0;background:none;cursor:pointer;display:grid;place-items:center}.yrv-l i{width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%);box-shadow:0 0 0 1px var(--line-strong)}.yrv-l [aria-pressed=true] i{box-shadow:0 0 0 3px var(--surface),0 0 0 5px var(--ink)}'+
'.yrv-s{display:inline-flex;border:1px solid var(--line-strong);border-radius:10px;padding:3px;gap:2px}.yrv-s button{min-height:38px;padding:0 14px;border:0;border-radius:7px;background:none;color:var(--ink-2,var(--ink));font-weight:700;font-size:.9rem;cursor:pointer}.yrv-s [aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}'+
'.yrv-w{flex:1 1 100%;width:100%;min-width:0;text-overflow:ellipsis}.yrv-y,.yrv-w{min-height:44px;border:1px solid var(--line-strong);border-radius:10px;background:var(--surface);color:var(--ink);font-weight:700;padding:0 10px;font-size:1rem}'+
'.yrv-f{grid-area:f;display:flex;gap:10px;padding:12px 18px 14px}.yrv-f button{flex:1;min-height:48px;display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:10px;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font-weight:700;cursor:pointer;padding:0 12px;white-space:nowrap}.yrv-f svg{width:18px;height:18px}.yrv-f .go{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}.yrv-f button:disabled{opacity:.55}'+
'@media (min-width:760px){.yrv{align-items:center;padding:24px}.yrv-b{border-radius:16px;height:min(760px,calc(100dvh - 48px));grid-template:"h h" auto "p c" minmax(0,1fr) "p f" auto/minmax(0,1fr) 330px}.yrv-p{padding:20px;border-radius:0 0 0 16px}.yrv-pi{inset:20px}.yrv-c{padding:20px;gap:20px}.yrv-r{flex-direction:column;align-items:flex-start}.yrv-w{flex:none}.yrv-f{flex-direction:column;padding:16px 20px 20px}.yrv-f button{flex:none}}'+
'@media (max-height:620px) and (max-width:759px){.yrv-c{padding-top:8px;gap:6px}.yrv-p{padding:8px}.yrv-pi{inset:8px}.yrv-f{padding:8px 18px 10px}}'+
'@media (min-width:760px) and (max-height:560px){.yrv{padding:12px}.yrv-b{height:calc(100dvh - 24px)}.yrv-h{padding-block:4px}.yrv-p{padding:12px}.yrv-pi{inset:12px}.yrv-c{padding:12px 16px;gap:14px}.yrv-r{flex-direction:row;align-items:center}.yrv-w{flex:1 1 100%}.yrv-f{flex-direction:row;padding:10px 16px 14px}.yrv-f button{flex:1}}'+
'html.yrv-on,html.yrv-on body{overflow:hidden}';
var I='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
var IC={x:I+'<path d="M18 6 6 18M6 6l12 12"/></svg>',share:I+'<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',dl:I+'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'};
/* people in their groups, in the order given; an entry with no group stands on its own */
function whoHTML(l){var g='',h='';l.forEach(function(x){if(x[2]!==g){if(g)h+='</optgroup>';g=x[2];if(g)h+='<optgroup label="'+esc(g)+'">';}h+='<option value="'+esc(x[0])+'">'+esc(x[1])+'</option>';});return h+(g?'</optgroup>':'');}
var cur=null, pick={look:'navy',shape:'story'};
function saveAs(name,blob,done){var u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},4000);done();}
function close(){
  if(!cur) return; var c=cur; cur=null; c.el.remove(); document.removeEventListener('keydown',c.key,true); document.documentElement.classList.remove('yrv-on'); if(c.url)URL.revokeObjectURL(c.url);
  try{if(c.back&&c.back.isConnected)c.back.focus({preventScroll:true});}catch(e){}
}
/* o: {years:['2026',...], year, data:function(year), crest:'../bb-crest.png', file:'name-for-the-picture', toast, save(name,blob,done)}
   who: optional list to choose from, {list:[[id,name,group],...], of:function(id) gives {years,year,data,file}} */
function open(o){
  close();
  if(!document.getElementById('yrvCss')){var st=document.createElement('style');st.id='yrvCss';st.textContent=CSS;document.head.appendChild(st);}
  var el=document.createElement('div'), c={el:el,back:document.activeElement,url:'',n:0,year:o.year,src:o,blob:null}; cur=c; el.className='yrv';
  var press=function(k,v,on,lab,inner){return '<button type="button" data-yr="'+k+'" data-v="'+v+'" aria-pressed="'+on+'"'+(lab?' aria-label="'+lab+'" title="'+lab+'"':'')+'>'+inner+'</button>';};
  el.innerHTML='<div class="yrv-b" role="dialog" aria-modal="true" aria-labelledby="yrvT" tabindex="-1"><div class="yrv-h"><h2 id="yrvT">Year in Review</h2><button type="button" class="yrv-x" data-yr="x" aria-label="Close">'+IC.x+'</button></div>'+
    '<div class="yrv-p"><div class="yrv-pi"><img alt=""></div></div>'+
    '<div class="yrv-c"><div class="yrv-r">'+(o.who?'<select class="yrv-w" aria-label="Who">'+whoHTML(o.who.list)+'</select>':'')+'<select class="yrv-y" aria-label="Year"></select>'+
      '<div class="yrv-s" role="group" aria-label="Shape">'+SHAPES.map(function(s){return press('shape',s[0],s[0]===pick.shape,'',s[1]);}).join('')+'</div></div>'+
      '<div class="yrv-l" role="group" aria-label="Colour">'+LOOKS.map(function(l){return press('look',l.id,l.id===pick.look,l.name,'<i style="--a:'+l.bg+';--b:'+l.hi+'"></i>');}).join('')+'</div></div>'+
    '<div class="yrv-f"></div></div>';
  var $=function(s){return el.querySelector(s);}, img=$('img'), foot=$('.yrv-f');
  /* Share only where the phone can share a picture; Save everywhere */
  var can=false; try{can=!!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'x.png',{type:'image/png'})]}));}catch(e){}
  foot.innerHTML=(can?'<button type="button" class="go" data-yr="share" disabled>'+IC.share+'Share</button>':'')+'<button type="button"'+(can?'':' class="go"')+' data-yr="save" disabled>'+IC.dl+'Save picture</button>';
  var ready=function(on){foot.querySelectorAll('button').forEach(function(b){b.disabled=!on;});};
  function paint(){
    var my=++c.n, d=c.src.data(c.year); ready(false); c.blob=null;
    Promise.all([fonts(),crest(o.crest)]).then(function(r){
      if(cur!==c||my!==c.n) return; d.crestImg=r[1];
      var cv=document.createElement('canvas'); draw(cv,d,pick.look,pick.shape);
      cv.toBlob(function(b){
        if(cur!==c||my!==c.n||!b) return; c.blob=b; var old=c.url; c.url=URL.createObjectURL(b); img.src=c.url; img.alt=label(d); img.dataset.n=my; if(old)URL.revokeObjectURL(old); ready(true);
      },'image/png');
    });
  }
  var name=function(){return c.src.file+'-'+c.year+(pick.shape==='post'?'-post':'')+'.png';}, say=o.toast||function(){};
  el.addEventListener('click',function(e){
    if(e.target===el) return close();
    var b=e.target.closest('[data-yr]'); if(!b) return; var k=b.dataset.yr;
    if(k==='x') return close();
    if(k==='look'||k==='shape'){pick[k]=b.dataset.v;el.querySelectorAll('[data-yr='+k+']').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});return paint();}
    if(!c.blob) return;
    if(k==='share'){navigator.share({files:[new File([c.blob],name(),{type:'image/png'})]}).catch(function(x){if(x&&x.name!=='AbortError')say('Could not share here. Use Save picture.');});return;}
    if(k==='save') (o.save||saveAs)(name(),c.blob,function(){say('Picture saved');});
  });
  var ys=$('.yrv-y'), wh=$('.yrv-w');
  var years=function(){var l=c.src.years;if(l.indexOf(c.year)<0)c.year=c.src.year;ys.innerHTML=l.map(function(y){return '<option'+(y===c.year?' selected':'')+'>'+esc(y)+'</option>';}).join('');ys.hidden=l.length<2;};   /* one year only: nothing to choose */
  years(); ys.addEventListener('change',function(){c.year=ys.value;paint();});
  if(wh) wh.addEventListener('change',function(){c.src=wh.value?o.who.of(wh.value):o;years();paint();});
  c.key=function(e){
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();return close();}
    if(e.key!=='Tab') return; var f=[].filter.call(el.querySelectorAll('button,select'),function(x){return !x.disabled&&!x.hidden;}), a=document.activeElement, i=f.indexOf(a);
    if(e.shiftKey?i<=0:i===f.length-1){e.preventDefault();f[e.shiftKey?f.length-1:0].focus();}
  };
  document.addEventListener('keydown',c.key,true);
  document.body.appendChild(el); document.documentElement.classList.add('yrv-on'); $('.yrv-b').focus({preventScroll:true}); paint();
}
window.BBReview={open:open,close:close,member:member,badges:badges,draw:draw};
})();
