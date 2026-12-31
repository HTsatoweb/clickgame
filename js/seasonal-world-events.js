/* Seasonal World Events v2 — shared by every page except KNclickgame.html.
   Local-calendar themes, continuous seasonal blends, button ornaments and lightweight ambience. */
(function SeasonalWorldEvents(){
  'use strict';
  if (window.__OMEGA_SEASONAL_WORLD_EVENTS_V2__) return;
  window.__OMEGA_SEASONAL_WORLD_EVENTS_V2__ = true;

  var DAY = 86400000;
  var PALETTES = {
    spring:   { label:'春 / SPRING', emoji:'🌸', rgb:[73,154,91], accent:[159,236,135], colors:['#f9a8d4','#fbcfe8','#86efac','#bef264'], kind:'petal', icon:'🌱', ui:{energy:'#6ee7a0',upgrade:'#f9a8d4',antimatter:'#fb7185',timeline:'#34d399',galaxy:'#a3e635',kimo:'#86efac'}, ambience:'若葉が広がり、桜の花びらが舞う季節。' },
    summer:   { label:'夏 / SUMMER', emoji:'🌊', rgb:[28,119,170], accent:[103,218,245], colors:['#7dd3fc','#38bdf8','#fde68a','#bae6fd'], kind:'sea', icon:'☀', ui:{energy:'#38bdf8',upgrade:'#facc15',antimatter:'#fb7185',timeline:'#818cf8',galaxy:'#22d3ee',kimo:'#67e8f9'}, ambience:'青い海のゆらめきと、太陽のきらめき。' },
    autumn:   { label:'秋 / AUTUMN', emoji:'🍁', rgb:[157,82,39], accent:[247,171,83], colors:['#f59e0b','#fb923c','#dc6b43','#eabf68'], kind:'leaf', icon:'🍂', ui:{energy:'#fb923c',upgrade:'#fbbf24',antimatter:'#f87171',timeline:'#d97706',galaxy:'#eab308',kimo:'#a3a635'}, ambience:'赤や金色の葉がゆっくり舞い落ちる季節。' },
    winter:   { label:'冬 / WINTER', emoji:'❄️', rgb:[65,111,160], accent:[183,225,255], colors:['#e0f2fe','#bae6fd','#ffffff','#bfdbfe'], kind:'snow', icon:'❄', ui:{energy:'#7dd3fc',upgrade:'#e0f2fe',antimatter:'#fb7185',timeline:'#a5b4fc',galaxy:'#38bdf8',kimo:'#a5f3fc'}, ambience:'静かな雪と、澄んだ冬の空気。' },
    christmas:{ label:'クリスマス / CHRISTMAS', emoji:'🎄', rgb:[83,111,78], accent:[255,207,111], colors:['#f8fafc','#fca5a5','#fcd34d','#86efac'], kind:'snow', icon:'🎄', ui:{energy:'#86efac',upgrade:'#fcd34d',antimatter:'#fca5a5',timeline:'#6ee7b7',galaxy:'#fde68a',kimo:'#4ade80'}, ambience:'雪、イルミネーション、赤と緑とゴールド。' },
    newyear:  { label:'お正月 / NEW YEAR', emoji:'🎍', rgb:[135,104,46], accent:[255,221,130], colors:['#fde68a','#fff7d6','#fb7185','#fbbf24'], kind:'spark', icon:'🎍', ui:{energy:'#facc15',upgrade:'#fef08a',antimatter:'#fb7185',timeline:'#f59e0b',galaxy:'#fde68a',kimo:'#86efac'}, ambience:'新年の金色の光と、華やかな祝福のきらめき。' }
  };
  var info=null, canvas=null, ctx=null, particles=[];
  var width=0,height=0,dpr=1,lastFrame=0,reduced=false;
  var mediaReduce=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
  var lastThemeSignature='',styleEl=null,decorateTimer=0,observer=null;
  var DAY_MS=DAY;

  function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
  function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t);}
  function mix(a,b,t){return a+(b-a)*t;}
  function mixColor(a,b,t){return [Math.round(mix(a[0],b[0],t)),Math.round(mix(a[1],b[1],t)),Math.round(mix(a[2],b[2],t))];}
  function rgb(c,a){return 'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';}
  function hexToRgb(hex){var h=String(hex||'#000').replace('#','');if(h.length===3)h=h.split('').map(function(x){return x+x;}).join('');return [parseInt(h.slice(0,2),16)||0,parseInt(h.slice(2,4),16)||0,parseInt(h.slice(4,6),16)||0];}
  function rgbToHex(c){return '#'+c.map(function(v){return clamp(Math.round(v),0,255).toString(16).padStart(2,'0');}).join('');}
  function mixHex(a,b,t){return rgbToHex(mixColor(hexToRgb(a),hexToRgb(b),t));}

  function getSeasonInfo(date){
    var y=date.getFullYear(),m=date.getMonth()+1,day=date.getDate();
    var fraction=(date.getHours()*3600+date.getMinutes()*60+date.getSeconds())/86400;
    var current=m>=3&&m<=5?'spring':m>=6&&m<=8?'summer':m>=9&&m<=11?'autumn':m===12?'christmas':'winter';
    var from=current,to=current,blend=1,special='';

    // New Year is fully active every Jan 1–7. The preceding week blends Christmas into it.
    if(m===1&&day<=7){current='newyear';from='newyear';to='newyear';blend=1;special='newyear';}
    else if(m===1&&day<=14){from='newyear';to='winter';blend=smooth(((day-7)+fraction)/7);current='winter';}
    else if(m===12&&day>=25){from='christmas';to='newyear';blend=smooth(((day-25)+fraction)/7);current='christmas';}
    else {
      // Blend each seasonal boundary continuously for ten days before and after it.
      var boundaries=[
        {month:3,from:'winter',to:'spring'},
        {month:6,from:'spring',to:'summer'},
        {month:9,from:'summer',to:'autumn'},
        {month:12,from:'autumn',to:'christmas'}
      ];
      var stamp=date.getTime(),found=null;
      for(var i=0;i<boundaries.length;i++){
        var b=boundaries[i],edge=new Date(y,b.month-1,1).getTime();
        var delta=(stamp-edge)/DAY_MS;
        if(delta>=-10&&delta<=10){found={b:b,delta:delta};break;}
      }
      if(found){from=found.b.from;to=found.b.to;blend=smooth((found.delta+10)/20);current=found.b.to;}
    }
    var p1=PALETTES[from]||PALETTES[current],p2=PALETTES[to]||PALETTES[current];
    var keys=['energy','upgrade','antimatter','timeline','galaxy','kimo'];
    var ui={energy:mixHex(p1.rgb?rgbToHex(p1.rgb):'#65c8dc',p2.rgb?rgbToHex(p2.rgb):'#65c8dc',blend)};
    keys.forEach(function(k){
      var defaults={energy:'#38bdf8',upgrade:'#facc15',antimatter:'#fb7185',timeline:'#a78bfa',galaxy:'#22d3ee',kimo:'#86efac'};
      var c1=(p1.ui&&p1.ui[k])||defaults[k],c2=(p2.ui&&p2.ui[k])||defaults[k];ui[k]=mixHex(c1,c2,blend);
    });
    var palette={rgb:mixColor(p1.rgb,p2.rgb,blend),accent:mixColor(p1.accent,p2.accent,blend),colors:blend<.5?p1.colors:p2.colors,kind:blend<.5?p1.kind:p2.kind,ui:ui};
    var label=(from!==to&&blend>.015&&blend<.985)?(p1.emoji+' '+p2.emoji+' SEASON SHIFT'):(PALETTES[current]||PALETTES.winter).label;
    var description=special==='newyear'?PALETTES.newyear.ambience:(blend<.5?p1.ambience:p2.ambience);
    return {id:current,eventKey:y+'-'+m+'-'+day,label:label,emoji:(PALETTES[current]||PALETTES.winter).emoji,description:description,from:from,to:to,blend:blend,palette:palette,isNewYear:special==='newyear',isChristmas:(m===12&&day<25)||from==='christmas'||to==='christmas',year:y};
  }

  function signature(next){return [next.id,next.from,next.to,Math.round(next.blend*100000)].join('|');}
  function applyTheme(next){
    var old=info;info=next;
    var root=document.documentElement,body=document.body;
    if(root){
      root.style.setProperty('--season-rgb',next.palette.rgb.join(','));
      root.style.setProperty('--season-accent',rgb(next.palette.accent,1));
      root.style.setProperty('--season-accent-rgb',next.palette.accent.join(','));
      root.style.setProperty('--season-wash',rgb(next.palette.rgb,.16));
      root.style.setProperty('--season-panel',rgb(next.palette.rgb,.18));
      var ui=next.palette.ui||{};
      if(ui.energy)root.style.setProperty('--color-energy',ui.energy);
      if(ui.upgrade)root.style.setProperty('--color-upgrade',ui.upgrade);
      if(ui.antimatter)root.style.setProperty('--color-antimatter',ui.antimatter);
      if(ui.timeline)root.style.setProperty('--color-timeline',ui.timeline);
      if(ui.galaxy)root.style.setProperty('--color-galaxy',ui.galaxy);
      if(ui.kimo)root.style.setProperty('--color-kimo',ui.kimo);
      if(ui.timeline)root.style.setProperty('--color-time',ui.timeline);
      root.style.setProperty('--border-strong',rgb(next.palette.accent,.58));
      root.style.setProperty('--border-color',rgb(next.palette.accent,.34));
      root.dataset.season=next.id;root.dataset.seasonBlend=String(next.blend.toFixed(5));
      var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',rgb(next.palette.rgb,1));
    }
    if(body){body.dataset.season=next.id;body.style.setProperty('--season-rgb',next.palette.rgb.join(','));}
    var title=document.querySelector('.game-title'),badge=document.getElementById('omegaSeasonBadge');
    if(title){
      if(!badge){badge=document.createElement('span');badge.id='omegaSeasonBadge';badge.className='omega-season-badge';title.appendChild(badge);}
      badge.textContent=next.emoji+' '+next.label+(next.isNewYear?' · 1/1–1/7':'');badge.title=next.description;
    } else if(badge){badge.textContent=next.emoji+' '+next.label;badge.title=next.description;}
    var keyChanged=!old||old.from!==next.from||old.to!==next.to||old.id!==next.id;
    if(keyChanged&&canvas)resetParticles();
    else if(particles.length){particles.forEach(function(p){p.color=randomColor();if(old&&Math.random()<.12)p.kind=chooseKind();});}
    decorateButtons();
    try{window.dispatchEvent(new CustomEvent('omega:seasonchange',{detail:next}));}catch(e){}
  }

  function makeStyle(){
    if(document.getElementById('omega-seasonal-world-style'))return;
    styleEl=document.createElement('style');styleEl.id='omega-seasonal-world-style';
    styleEl.textContent=`
      :root{--season-rgb:92,137,178;--season-accent:#b7e1ff;--season-accent-rgb:183,225,255;--season-wash:rgba(92,137,178,.16)}
      html[data-season] body{background-color:color-mix(in srgb,rgb(var(--season-rgb)) 15%,#030812)!important;background-image:radial-gradient(ellipse at 50% 0%,rgba(var(--season-rgb),.31),transparent 58%),radial-gradient(ellipse at 12% 82%,rgba(var(--season-accent-rgb),.12),transparent 42%),linear-gradient(135deg,rgba(var(--season-rgb),.06),transparent 55%)!important;background-attachment:fixed!important;transition:background-color 3.2s ease,background-image 3.2s ease,color 2s ease}
      html[data-season] body :is(.column-left,.column-center,.column-right){background:linear-gradient(145deg,rgba(var(--season-rgb),.16),rgba(3,9,19,.84) 58%,rgba(var(--season-accent-rgb),.055))!important;border-color:rgba(var(--season-accent-rgb),.42)!important;transition:background 3s ease,border-color 3s ease}
      html[data-season] body :is(.display-group,.stat-scroller-box,.log-stream-box,.settings-group,.prestige-wrapper,.upgrade-matrix-grid,.notification-center-container,.tab-pane,.eh-hist,.guide-text-block,.factory-linear-card,.card-upgrade-node,.automation-control-row){background:linear-gradient(145deg,rgba(var(--season-rgb),.22),rgba(8,18,32,.94) 66%,rgba(var(--season-accent-rgb),.07))!important;border-color:rgba(var(--season-accent-rgb),.34)!important;transition:background 2.8s ease,border-color 2.8s ease,box-shadow 2.8s ease}
      html[data-season] body :is(#mqsRoot .mqs-box,#mz500Root .mz500-box,#omegaExpansionRoot,#megaPanel,#omega1000Panel .ov3-card,#ov5DiagnosticPanel .ov5-dialog,#dopaArcade .box){background:radial-gradient(ellipse at 100% 0%,rgba(var(--season-accent-rgb),.14),transparent 48%),linear-gradient(145deg,rgba(var(--season-rgb),.26),rgba(7,17,31,.97) 66%,rgba(var(--season-accent-rgb),.09))!important;border-color:rgba(var(--season-accent-rgb),.58)!important;transition:background 3s ease,border-color 3s ease}
      html[data-season] body :is(#mqsRoot article,#mqsRoot .mqs-card,#mz500Root .mz500-card,#mz500Root .mz500-game,#mz500Root .mz500-grid article,#omegaExpansionRoot .ox-card,#omegaExpansionRoot .ox-list>div,#megaPanel .mg-row,#dopaArcade .box){background-color:rgba(var(--season-rgb),.17)!important;border-color:rgba(var(--season-accent-rgb),.33)!important;transition:background-color 3s ease,border-color 3s ease}
      html[data-season] body :is(.pane-heading,.prestige-title-bar,.right-header,.tab-navigation-bar){background:linear-gradient(100deg,rgba(var(--season-rgb),.43),rgba(10,23,40,.94) 72%,rgba(var(--season-accent-rgb),.17))!important;border-color:rgba(var(--season-accent-rgb),.47)!important;transition:background 2.8s ease,border-color 2.8s ease}
      html[data-season] body :is(button,a,.tab-trigger-button,.btn-utility,.btn-back,.btn-download,.btn-action-prestige,.lang-select,.product-btn){border-color:color-mix(in srgb,var(--season-accent) 62%,#29445c)!important;transition:border-color 2.5s ease,color 2.5s ease,background-color 2.5s ease,box-shadow .2s ease}
      html[data-season] body :is(button,.tab-trigger-button,.btn-utility,.btn-action-prestige,.product-btn){background-image:linear-gradient(120deg,rgba(var(--season-rgb),.25),rgba(var(--season-accent-rgb),.045) 62%,transparent)!important}
      html[data-season] body :is(.tab-trigger-button.active,.btn-back,.lang-select,.btn-download,.btn-utility,.btn-action-prestige){box-shadow:inset 0 -2px 0 rgba(var(--season-accent-rgb),.74),0 3px 12px rgba(var(--season-rgb),.12)!important}
      html[data-season] body :is(.pane-heading,.section-header,.game-title,h2){text-decoration-color:var(--season-accent)!important;text-shadow:0 0 20px rgba(var(--season-accent-rgb),.28);transition:color 2.6s ease,text-shadow 2.6s ease}
      html[data-season] body .game-title{border-bottom-color:rgba(var(--season-accent-rgb),.42)!important}
      html[data-season] body .click-core-btn{background:radial-gradient(circle at 34% 23%,rgba(var(--season-accent-rgb),.98),rgba(var(--season-rgb),.88) 44%,#07182b 83%)!important;border-color:rgba(var(--season-accent-rgb),.98)!important;box-shadow:0 0 0 6px rgba(var(--season-rgb),.17),0 0 0 8px rgba(var(--season-accent-rgb),.38),0 10px 0 #04111f,0 0 42px rgba(var(--season-rgb),.48),inset 0 3px 9px #ffffff66!important;transition:background 3s ease,border-color 3s ease,box-shadow 3s ease!important}
      html[data-season] body .click-core-btn::before{border-color:rgba(var(--season-accent-rgb),.72)!important}
      html[data-season] body .click-core-btn::after{border-color:rgba(var(--season-rgb),.82)!important}
      .omega-season-badge{display:block;width:max-content;max-width:100%;margin:6px auto 0;padding:4px 10px;border:1px solid color-mix(in srgb,var(--season-accent) 68%,transparent);border-radius:999px;background:linear-gradient(90deg,rgba(var(--season-rgb),.36),rgba(4,12,24,.76));color:var(--season-accent)!important;-webkit-text-fill-color:var(--season-accent)!important;font:800 10px/1.25 system-ui,sans-serif;letter-spacing:.08em;text-shadow:0 0 12px color-mix(in srgb,var(--season-accent) 42%,transparent);transition:all 2.6s ease}
      #omegaSeasonCorner{position:fixed;right:10px;top:10px;z-index:25;pointer-events:none;padding:7px 11px;border:1px solid rgba(var(--season-accent-rgb),.5);border-radius:999px;background:rgba(3,9,18,.8);color:var(--season-accent);font:800 10px/1.2 system-ui,sans-serif;letter-spacing:.06em;backdrop-filter:blur(8px);box-shadow:0 4px 18px rgba(0,0,0,.24);transition:all 2.8s ease}
      #seasonalFxCanvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none!important;z-index:18!important;opacity:.78;contain:strict;transition:opacity 2s ease}
      .seasonal-button-target{position:relative!important;isolation:isolate!important}
      .seasonal-button-ornament{position:absolute;top:1px;right:5px;z-index:3;pointer-events:none!important;user-select:none;display:inline-block;font:800 11px/1 system-ui,sans-serif;opacity:.64;filter:drop-shadow(0 1px 3px rgba(var(--season-rgb),.78));transform:rotate(7deg);transition:opacity 2s ease,filter 2s ease}
      html[data-season] body .click-core-btn .seasonal-button-ornament{top:10px;right:12px;font-size:15px;opacity:.82}
      html[data-season="spring"] .seasonal-button-ornament{color:#a7f3a0}
      html[data-season="summer"] .seasonal-button-ornament{color:#fde68a}
      html[data-season="autumn"] .seasonal-button-ornament{color:#fdba74}
      html[data-season="winter"] .seasonal-button-ornament{color:#e0f2fe}
      html[data-season="christmas"] .seasonal-button-ornament{color:#fcd34d}
      html[data-season="newyear"] .seasonal-button-ornament{color:#fde68a}
      @media(max-width:760px){.omega-season-badge{font-size:9px}#seasonalFxCanvas{opacity:.62}}
      @media(prefers-reduced-motion:reduce){#seasonalFxCanvas{opacity:.28}.seasonal-button-ornament{transition:none!important}}
    `;
    document.head.appendChild(styleEl);
  }

  function buttonSymbol(){
    if(!info)return '✦';
    if(info.from!==info.to&&info.blend>.27&&info.blend<.73)return (PALETTES[info.from].icon||'✦')+' '+(PALETTES[info.to].icon||'✦');
    return (PALETTES[info.to]||PALETTES[info.id]||PALETTES.winter).icon;
  }
  function decorateButtons(){
    if(!document.body||!info)return;
    var symbol=buttonSymbol();
    var nodes=document.querySelectorAll('button:not([data-season-decor-off]),.tab-trigger-button,.btn-utility,.btn-action-prestige,.product-btn');
    var count=0;
    for(var i=0;i<nodes.length&&count<180;i++){
      var b=nodes[i];
      if(!b||b.closest('#omega1000Panel,#mqsRoot,#mz500Root,#omegaExpansionRoot,#megaPanel,#ov5DiagnosticPanel'))continue;
      if(b.hidden||b.getAttribute('aria-hidden')==='true')continue;
      var r=b.getBoundingClientRect();if(r.width<18||r.height<18||r.bottom<0||r.top>(window.innerHeight||0))continue;
      b.classList.add('seasonal-button-target');
      var ornament=b.querySelector(':scope > .seasonal-button-ornament');
      if(!ornament){ornament=document.createElement('span');ornament.className='seasonal-button-ornament';ornament.setAttribute('aria-hidden','true');b.appendChild(ornament);}
      ornament.textContent=symbol;
      ornament.style.opacity=(.3+.42*(info.from===info.to?1:Math.abs(info.blend-.5)*2)).toFixed(2);
      count++;
    }
  }
  function scheduleDecorate(){if(decorateTimer)return;decorateTimer=setTimeout(function(){decorateTimer=0;decorateButtons();},180);}

  function particleCount(){
    if(reduced||window.isLightweightMode===true||window.renderPreset==='low'||window.renderPreset==='hell')return 9;
    return clamp(Math.round((width*height)/29000),18,58);
  }
  function randomColor(){var a=(info&&info.palette&&info.palette.colors)||PALETTES.winter.colors;return a[Math.floor(Math.random()*a.length)];}
  function chooseKind(){
    if(!info)return 'snow';
    if(info.from===info.to)return (PALETTES[info.id]||PALETTES.winter).kind;
    return Math.random()<info.blend?(PALETTES[info.to]||PALETTES.winter).kind:(PALETTES[info.from]||PALETTES.winter).kind;
  }
  function resetParticles(){
    var n=particleCount();particles=[];
    for(var i=0;i<n;i++)particles.push({x:Math.random()*Math.max(1,width),y:Math.random()*Math.max(1,height),vx:(Math.random()-.5)*.48,vy:.22+Math.random()*.9,size:1.8+Math.random()*5.2,rot:Math.random()*Math.PI*2,vr:(Math.random()-.5)*.027,phase:Math.random()*Math.PI*2,kind:chooseKind(),color:randomColor(),alpha:.3+Math.random()*.5,drift:.3+Math.random()*.95});
  }
  function resize(){if(!canvas||!ctx)return;width=Math.max(1,window.innerWidth||1);height=Math.max(1,window.innerHeight||1);dpr=clamp(window.devicePixelRatio||1,1,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);resetParticles();}
  function drawPetal(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.fillStyle=p.color;ctx.globalAlpha=p.alpha*.8;ctx.beginPath();ctx.ellipse(0,0,p.size*.62,p.size*1.35,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  function drawLeaf(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.fillStyle=p.color;ctx.globalAlpha=p.alpha*.86;ctx.beginPath();ctx.moveTo(0,-p.size*1.35);ctx.quadraticCurveTo(p.size*1.5,-p.size*.4,0,p.size*1.5);ctx.quadraticCurveTo(-p.size*1.35,0,0,-p.size*1.35);ctx.fill();ctx.strokeStyle='rgba(80,43,20,.5)';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(0,-p.size);ctx.lineTo(0,p.size*1.12);ctx.stroke();ctx.restore();}
  function drawSnow(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=p.alpha*.8;ctx.strokeStyle=p.color;ctx.lineWidth=Math.max(.7,p.size*.23);ctx.lineCap='round';if(p.size<3.1){ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(0,0,p.size*.55,0,Math.PI*2);ctx.fill();}else{for(var i=0;i<3;i++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(-p.size,0);ctx.lineTo(p.size,0);ctx.stroke();}}ctx.restore();}
  function drawSpark(p){ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=p.alpha*(.42+.5*Math.sin(p.phase));ctx.fillStyle=p.color;ctx.shadowBlur=10;ctx.shadowColor=p.color;ctx.beginPath();ctx.arc(0,0,p.size*.52,0,Math.PI*2);ctx.fill();ctx.strokeStyle=p.color;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-p.size*1.5,0);ctx.lineTo(p.size*1.5,0);ctx.moveTo(0,-p.size*1.5);ctx.lineTo(0,p.size*1.5);ctx.stroke();ctx.restore();}
  function drawSeaGlint(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.25);ctx.globalAlpha=p.alpha*.8;ctx.fillStyle=p.color;ctx.beginPath();ctx.ellipse(0,0,p.size*1.5,p.size*.38,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  function drawSpringGround(now){
    var base=height*.965;ctx.save();ctx.lineCap='round';
    for(var i=0;i<Math.max(35,Math.floor(width/14));i++){
      var x=(i/(Math.max(35,Math.floor(width/14))-1))*width,h=5+((i*17)%13),swing=Math.sin(now*.0015+i*.7)*3;
      ctx.beginPath();ctx.moveTo(x,base);ctx.quadraticCurveTo(x+swing,base-h*.6,x+swing*1.7,base-h);
      ctx.strokeStyle='rgba(117,211,112,'+(.16+(i%4)*.035)+')';ctx.lineWidth=1.3;ctx.stroke();
    }ctx.restore();
  }
  function drawEnvironment(now){
    if(!info||!ctx)return;var pal=info.palette,blend=info.blend;
    var grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,rgb(pal.rgb,.09));grad.addColorStop(.58,'rgba(0,0,0,0)');grad.addColorStop(1,rgb(pal.rgb,.13));ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
    if(info.id==='spring'||info.from==='spring'||info.to==='spring')drawSpringGround(now);
    if(info.id==='summer'||info.from==='summer'||info.to==='summer'){
      var amp=height*.013,base=height*.91;
      for(var w=0;w<4;w++){ctx.beginPath();for(var x=0;x<=width;x+=10){var y=base+w*height*.022+Math.sin(x*.011+now*.00042+w*1.3)*amp;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='rgba(94,211,255,'+(.19-w*.032)+')';ctx.lineWidth=1.2+w*.35;ctx.stroke();}
      for(var h=0;h<4;h++){var hy=height*(.15+h*.1)+Math.sin(now*.0003+h)*9;ctx.beginPath();ctx.moveTo(0,hy);ctx.bezierCurveTo(width*.25,hy-7,width*.55,hy+7,width,hy-2);ctx.strokeStyle='rgba(255,213,130,.08)';ctx.lineWidth=2.4;ctx.stroke();}
      ctx.fillStyle='rgba(255,210,120,.08)';ctx.beginPath();ctx.arc(width*.86,height*.13,Math.min(width,height)*.045,0,Math.PI*2);ctx.fill();
    }
    if(info.id==='christmas'||info.to==='christmas'||info.from==='christmas'||info.to==='newyear'){
      ctx.beginPath();ctx.moveTo(0,16);ctx.bezierCurveTo(width*.22,42,width*.38,2,width*.58,24);ctx.bezierCurveTo(width*.76,42,width*.88,8,width,23);ctx.strokeStyle='rgba(104,180,126,.42)';ctx.lineWidth=2.5;ctx.stroke();
      var bulbs=Math.max(8,Math.floor(width/82));for(var b=0;b<bulbs;b++){var bx=(b/(bulbs-1))*width,by=20+Math.sin(b*.85)*10;ctx.beginPath();ctx.arc(bx,by,2.5,0,Math.PI*2);ctx.fillStyle=['#fca5a5','#fcd34d','#86efac','#93c5fd'][b%4];ctx.globalAlpha=.5+.3*Math.sin(now*.002+b);ctx.shadowBlur=9;ctx.shadowColor=ctx.fillStyle;ctx.fill();ctx.shadowBlur=0;}ctx.globalAlpha=1;
    }
    if(info.isNewYear||info.to==='newyear'){
      for(var s=0;s<5;s++){var sx=(s%2===0?width*(.08+s*.025):width*(.92-s*.025)),sy=height*(s<2?.16:.69),pulse=(Math.sin(now*.0012+s*1.8)+1)/2;ctx.globalAlpha=.15+.22*pulse;ctx.strokeStyle='#fbdc91';ctx.lineWidth=1.2;for(var r=0;r<10;r++){var a=r*Math.PI/5+now*.00012;ctx.beginPath();ctx.moveTo(sx+Math.cos(a)*4,sy+Math.sin(a)*4);ctx.lineTo(sx+Math.cos(a)*(15+pulse*15),sy+Math.sin(a)*(15+pulse*15));ctx.stroke();}}ctx.globalAlpha=1;
    }
  }
  function frame(now){
    requestAnimationFrame(frame);if(document.hidden||!ctx)return;if(now-lastFrame<30)return;var dt=Math.min(2,(now-lastFrame||30)/30);lastFrame=now;ctx.clearRect(0,0,width,height);drawEnvironment(now);
    for(var i=0;i<particles.length;i++){var p=particles[i];p.phase+=.025*dt;p.rot+=p.vr*dt;p.x+=p.vx*dt+Math.sin(p.phase)*p.drift*.32*dt;if(p.kind==='spark')p.y-=p.vy*.45*dt;else p.y+=p.vy*dt;if(p.x<-20)p.x=width+20;if(p.x>width+20)p.x=-20;if(p.y>height+24){p.y=-20;p.x=Math.random()*width;p.kind=chooseKind();p.color=randomColor();}if(p.y<-28){p.y=height+10;p.x=Math.random()*width;}if(p.kind==='petal')drawPetal(p);else if(p.kind==='leaf')drawLeaf(p);else if(p.kind==='spark')drawSpark(p);else if(p.kind==='sea')drawSeaGlint(p);else drawSnow(p);}
  }
  function updateCalendar(){
    var next=getSeasonInfo(new Date()),sig=signature(next);
    if(sig!==lastThemeSignature){lastThemeSignature=sig;applyTheme(next);}
  }
  function init(){
    if(!document.body||!document.head)return;
    makeStyle();reduced=!!(mediaReduce&&mediaReduce.matches);
    // Apply the visual palette even if canvas rendering is unavailable.
    updateCalendar();
    canvas=document.createElement('canvas');canvas.id='seasonalFxCanvas';canvas.setAttribute('aria-hidden','true');document.body.insertBefore(canvas,document.body.firstChild||null);
    try{ctx=canvas.getContext('2d',{alpha:true,desynchronized:true});}catch(e){ctx=null;}
    if(!ctx){canvas.remove();canvas=null;}else{resize();requestAnimationFrame(frame);}
    window.addEventListener('resize',resize,{passive:true});
    document.addEventListener('visibilitychange',function(){if(!document.hidden)lastFrame=0;});
    if(mediaReduce&&mediaReduce.addEventListener)mediaReduce.addEventListener('change',function(e){reduced=!!e.matches;resetParticles();});
    setInterval(updateCalendar,30000);
    if(window.MutationObserver){
      observer=new MutationObserver(function(records){
        var meaningful=false;
        for(var i=0;i<records.length;i++){
          var added=records[i].addedNodes;
          for(var j=0;j<added.length;j++){
            var n=added[j];if(n.nodeType===1&&!(n.classList&&n.classList.contains('seasonal-button-ornament'))){meaningful=true;break;}
          }
          if(meaningful)break;
        }
        if(meaningful)scheduleDecorate();
      });
      observer.observe(document.body,{childList:true,subtree:true});
    }
    scheduleDecorate();
    if(!document.querySelector('.game-title')){
      var corner=document.createElement('div');corner.id='omegaSeasonCorner';corner.setAttribute('aria-hidden','true');corner.textContent=(info?info.emoji:'✦')+' '+(info?info.label:'SEASONAL WORLD');document.body.appendChild(corner);
      window.addEventListener('omega:seasonchange',function(e){var d=e.detail||{};corner.textContent=(d.emoji||'✦')+' '+(d.label||'SEASONAL WORLD');});
    }
  }
  window.OMEGASeasonal={getInfo:function(){return info||getSeasonInfo(new Date());},getInfoForDate:function(date){return getSeasonInfo(date instanceof Date?date:new Date(date));},refresh:updateCalendar,decorate:decorateButtons};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
