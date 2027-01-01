/* Seasonal World Events v2 — shared by every page except KNclickgame.html.
   Local-calendar themes, continuous seasonal blends, button ornaments and lightweight ambience. */
(function SeasonalWorldEvents(){
  'use strict';
  if (window.__OMEGA_SEASONAL_WORLD_EVENTS_V2__) return;
  window.__OMEGA_SEASONAL_WORLD_EVENTS_V2__ = true;

  var DAY = 86400000;
  var PALETTES = {
    earlySpring:{label:'春の目覚め / EARLY SPRING',emoji:'🌱',rgb:[67,135,83],accent:[166,226,151],colors:['#bbf7d0','#86efac','#fbcfe8','#d9f99d'],kind:'petal',icon:'🌱',ui:{energy:'#86efac',upgrade:'#bbf7d0',antimatter:'#fb7185',timeline:'#34d399',galaxy:'#a3e635',kimo:'#bef264'},ambience:'雪解けの大地に小さな芽が顔を出し、春が始まる。'},
    spring:   { label:'春 / SPRING', emoji:'🌸', rgb:[145,91,121], accent:[255,185,213], colors:['#f9a8d4','#fbcfe8','#86efac','#bef264'], kind:'petal', icon:'🌱', ui:{energy:'#6ee7a0',upgrade:'#f9a8d4',antimatter:'#fb7185',timeline:'#34d399',galaxy:'#a3e635',kimo:'#86efac'}, ambience:'桜色の花びら、蝶、若葉があふれる春。' },
    freshGreen:{label:'新緑 / FRESH GREEN',emoji:'🍃',rgb:[45,121,78],accent:[171,235,151],colors:['#86efac','#bef264','#d9f99d','#fef3c7'],kind:'leaf',icon:'🍃',ui:{energy:'#4ade80',upgrade:'#bef264',antimatter:'#fb7185',timeline:'#34d399',galaxy:'#a3e635',kimo:'#86efac'},ambience:'木漏れ日とみずみずしい若葉が広がる。'},
    earlySummer:{label:'初夏 / EARLY SUMMER',emoji:'☔',rgb:[36,111,128],accent:[151,222,234],colors:['#bae6fd','#7dd3fc','#a7f3d0','#c4b5fd'],kind:'rain',icon:'☔',ui:{energy:'#67e8f9',upgrade:'#a5f3fc',antimatter:'#fb7185',timeline:'#5eead4',galaxy:'#38bdf8',kimo:'#99f6e4'},ambience:'雨粒が窓を伝い、紫陽花が雨に濡れて輝く。'},
    summer:   { label:'夏 / SUMMER', emoji:'🌊', rgb:[28,119,170], accent:[103,218,245], colors:['#7dd3fc','#38bdf8','#fde68a','#bae6fd'], kind:'sea', icon:'☀', ui:{energy:'#38bdf8',upgrade:'#facc15',antimatter:'#fb7185',timeline:'#818cf8',galaxy:'#22d3ee',kimo:'#67e8f9'}, ambience:'青い海のゆらめき、水面反射、太陽のきらめき。' },
    summerFestival:{label:'夏祭り / SUMMER FESTIVAL',emoji:'🏮',rgb:[104,63,111],accent:[255,207,135],colors:['#fcd34d','#fb7185','#c4b5fd','#7dd3fc'],kind:'spark',icon:'🏮',ui:{energy:'#fbbf24',upgrade:'#fcd34d',antimatter:'#fb7185',timeline:'#c084fc',galaxy:'#67e8f9',kimo:'#f9a8d4'},ambience:'提灯の灯りと花火が夏の夜空を彩る。'},
    earlyAutumn:{label:'秋の気配 / EARLY AUTUMN',emoji:'🍃',rgb:[133,105,58],accent:[238,190,111],colors:['#d9f99d','#fcd34d','#fb923c','#fde68a'],kind:'leaf',icon:'🍃',ui:{energy:'#fbbf24',upgrade:'#fde68a',antimatter:'#fb7185',timeline:'#d97706',galaxy:'#eab308',kimo:'#a3a635'},ambience:'風が涼しくなり、木々が少しずつ色づき始める。'},
    autumn:   { label:'秋 / AUTUMN', emoji:'🍁', rgb:[157,82,39], accent:[247,171,83], colors:['#f59e0b','#fb923c','#dc6b43','#eabf68'], kind:'leaf', icon:'🍂', ui:{energy:'#fb923c',upgrade:'#fbbf24',antimatter:'#f87171',timeline:'#d97706',galaxy:'#eab308',kimo:'#a3a635'}, ambience:'赤や金色の葉がゆっくり舞い落ちる紅葉の森。' },
    lateAutumn:{label:'秋夜 / AUTUMN NIGHT',emoji:'🌌',rgb:[77,73,120],accent:[194,178,255],colors:['#c4b5fd','#fbbf24','#a5b4fc','#fdba74'],kind:'spark',icon:'🌌',ui:{energy:'#a5b4fc',upgrade:'#c4b5fd',antimatter:'#fb7185',timeline:'#a78bfa',galaxy:'#818cf8',kimo:'#ddd6fe'},ambience:'澄んだ秋の夜空に星屑が流れ、琥珀色の灯りがともる。'},
    winter:   { label:'冬 / WINTER', emoji:'❄️', rgb:[65,111,160], accent:[183,225,255], colors:['#e0f2fe','#bae6fd','#ffffff','#bfdbfe'], kind:'snow', icon:'❄', ui:{energy:'#7dd3fc',upgrade:'#e0f2fe',antimatter:'#fb7185',timeline:'#a5b4fc',galaxy:'#38bdf8',kimo:'#a5f3fc'}, ambience:'静かな雪と、澄んだ冬の空気。' },
    christmas:{ label:'クリスマス / CHRISTMAS', emoji:'🎄', rgb:[83,111,78], accent:[255,207,111], colors:['#f8fafc','#fca5a5','#fcd34d','#86efac'], kind:'snow', icon:'🎄', ui:{energy:'#86efac',upgrade:'#fcd34d',antimatter:'#fca5a5',timeline:'#6ee7b7',galaxy:'#fde68a',kimo:'#4ade80'}, ambience:'雪、イルミネーション、赤と緑とゴールド。' },
    newyear:  { label:'お正月 / NEW YEAR', emoji:'🎍', rgb:[135,104,46], accent:[255,221,130], colors:['#fde68a','#fff7d6','#fb7185','#fbbf24'], kind:'spark', icon:'🎍', ui:{energy:'#facc15',upgrade:'#fef08a',antimatter:'#fb7185',timeline:'#f59e0b',galaxy:'#fde68a',kimo:'#86efac'}, ambience:'新年の金色の光と、華やかな祝福のきらめき。' }
  };
  var info=null, canvas=null, ctx=null, particles=[], fireworks=[];
  var width=0,height=0,dpr=1,lastFrame=0,reduced=false,rafId=0;
  var mediaReduce=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
  var lastThemeSignature='',styleEl=null,decorateTimer=0,observer=null;
  var decorateRoots=[],calendarTimer=0,countdownTimer=0,celebrationTimer=0;
  var countdownTarget=0,celebrationUntil=0,nextFireworkAt=0,lastKnownYear=(new Date()).getFullYear();
  var uiMode='standard',toolsPanel=null,toolsButton=null,modEntriesCache=null,neonVisualModeSnapshot=null;
  var DAY_MS=DAY,UI_MODE_KEY='omega_world_ui_mode_v1',MOD_VAULT_KEY='omega_mod_code_vault_v1';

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
    var current=m===1&&day<=7?'newyear':m<=2?'winter':m===3?'earlySpring':m===4?'spring':m===5?'freshGreen':m===6?'earlySummer':m===7?'summer':m===8?'summerFestival':m===9?'earlyAutumn':m===10?'autumn':m===11?'lateAutumn':'christmas';
    var from=current,to=current,blend=1,special=current==='newyear'?'newyear':'';
    var stamp=date.getTime(),edge=null,transition=null;
    // Three-day soft transitions keep the monthly event changes smooth without changing the event dates.
    var transitions=[
      {month:1,day:8,from:'newyear',to:'winter'},
      {month:3,day:1,from:'winter',to:'earlySpring'},
      {month:4,day:1,from:'earlySpring',to:'spring'},
      {month:5,day:1,from:'spring',to:'freshGreen'},
      {month:6,day:1,from:'freshGreen',to:'earlySummer'},
      {month:7,day:1,from:'earlySummer',to:'summer'},
      {month:8,day:1,from:'summer',to:'summerFestival'},
      {month:9,day:1,from:'summerFestival',to:'earlyAutumn'},
      {month:10,day:1,from:'earlyAutumn',to:'autumn'},
      {month:11,day:1,from:'autumn',to:'lateAutumn'},
      {month:12,day:1,from:'lateAutumn',to:'christmas'}
    ];
    if(special!=='newyear'){
      for(var i=0;i<transitions.length;i++){
        var t=transitions[i];edge=new Date(y,t.month-1,t.day).getTime();var delta=(stamp-edge)/DAY_MS;
        if(delta>=0&&delta<3){transition={item:t,delta:delta};break;}
      }
      // The final three days of December gently lead into the fixed Jan 1–7 celebration.
      if(!transition&&m===12&&day>=29){transition={item:{from:'christmas',to:'newyear'},delta:day-29+fraction};}
      if(transition){from=transition.item.from;to=transition.item.to;blend=smooth(transition.delta/3);}
    }
    var p1=PALETTES[from]||PALETTES[current],p2=PALETTES[to]||PALETTES[current];
    var keys=['energy','upgrade','antimatter','timeline','galaxy','kimo'];
    var ui={energy:mixHex(rgbToHex(p1.rgb),rgbToHex(p2.rgb),blend)};
    keys.forEach(function(k){
      var defaults={energy:'#38bdf8',upgrade:'#facc15',antimatter:'#fb7185',timeline:'#a78bfa',galaxy:'#22d3ee',kimo:'#86efac'};
      var c1=(p1.ui&&p1.ui[k])||defaults[k],c2=(p2.ui&&p2.ui[k])||defaults[k];ui[k]=mixHex(c1,c2,blend);
    });
    var palette={rgb:mixColor(p1.rgb,p2.rgb,blend),accent:mixColor(p1.accent,p2.accent,blend),colors:p1.colors.map(function(c,i){return mixHex(c,p2.colors[i%p2.colors.length],blend);}),kind:blend<.5?p1.kind:p2.kind,ui:ui};
    var label=(from!==to&&blend>.015&&blend<.985)?(p1.emoji+' '+p2.emoji+' SEASON SHIFT'):(PALETTES[current]||PALETTES.winter).label;
    var description=special==='newyear'?PALETTES.newyear.ambience:(blend<.5?p1.ambience:p2.ambience);
    return {id:current,eventKey:y+'-'+current,label:label,emoji:(PALETTES[current]||PALETTES.winter).emoji,description:description,from:from,to:to,blend:blend,palette:palette,isNewYear:special==='newyear',isChristmas:m===12||from==='christmas'||to==='christmas',year:y};
  }

  function signature(next){return [next.id,next.from,next.to,Math.round(next.blend*25000)].join('|');}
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
    if(!badge){
      badge=document.createElement('span');badge.id='omegaSeasonBadge';badge.className='omega-season-badge';
      var widget=document.getElementById('omegaSeasonWidget');
      if(!widget){widget=document.createElement('span');widget.id='omegaSeasonWidget';widget.className='omega-season-widget';}
      widget.appendChild(badge);
      if(title){title.appendChild(widget);}
      else {
        var corner=document.getElementById('omegaSeasonCorner');
        if(!corner){corner=document.createElement('div');corner.id='omegaSeasonCorner';document.body.appendChild(corner);}
        corner.appendChild(widget);
      }
    }
    badge.textContent=next.emoji+' '+next.label+(next.isNewYear?' · 1/1–1/7':'');badge.title=next.description;
    installWorldToolsButton();
    var keyChanged=!old||old.from!==next.from||old.to!==next.to||old.id!==next.id;
    if(keyChanged&&canvas)resetParticles();
    else if(particles.length){particles.forEach(function(p){p.color=randomColor();if(old&&Math.random()<.12)p.kind=chooseKind();});}
    if(keyChanged)decorateButtons();
    if(keyChanged)try{window.dispatchEvent(new CustomEvent('omega:seasonchange',{detail:next}));}catch(e){}
  }

  function makeStyle(){
    if(document.getElementById('omega-seasonal-world-style'))return;
    styleEl=document.createElement('style');styleEl.id='omega-seasonal-world-style';
    styleEl.textContent=`
      :root{--season-rgb:92,137,178;--season-accent:#b7e1ff;--season-accent-rgb:183,225,255;--season-wash:rgba(92,137,178,.16)}
      html[data-season] body{background-color:color-mix(in srgb,rgb(var(--season-rgb)) 15%,#030812)!important;background-image:radial-gradient(ellipse at 50% 0%,rgba(var(--season-rgb),.31),transparent 58%),radial-gradient(ellipse at 12% 82%,rgba(var(--season-accent-rgb),.12),transparent 42%),linear-gradient(135deg,rgba(var(--season-rgb),.06),transparent 55%)!important;background-attachment:fixed!important;transition:background-color 3.2s ease,background-image 3.2s ease,color 2s ease}
      html[data-season] body :is(.column-left,.column-center,.column-right){background:linear-gradient(145deg,rgba(var(--season-rgb),.16),rgba(3,9,19,.84) 58%,rgba(var(--season-accent-rgb),.055))!important;border-color:rgba(var(--season-accent-rgb),.42)!important;transition:background 3s ease,border-color 3s ease}
      html[data-season] body :is(.display-group,.stat-scroller-box,.log-stream-box,.settings-group,.prestige-wrapper,.upgrade-matrix-grid,.notification-center-container,.tab-pane,.eh-hist,.guide-text-block,.factory-linear-card,.card-upgrade-node,.automation-control-row,.mz-progress-board,.mz-season-pass){background:linear-gradient(145deg,rgba(var(--season-rgb),.22),rgba(8,18,32,.94) 66%,rgba(var(--season-accent-rgb),.07))!important;border-color:rgba(var(--season-accent-rgb),.34)!important;transition:background 2.8s ease,border-color 2.8s ease,box-shadow 2.8s ease}
      html[data-season] body :is(#mqsRoot .mqs-box,#mz500Root .mz500-box,#omegaExpansionRoot,#megaPanel,#omega1000Panel .ov3-card,#ov5DiagnosticPanel .ov5-dialog,#dopaArcade .box){background:radial-gradient(ellipse at 100% 0%,rgba(var(--season-accent-rgb),.14),transparent 48%),linear-gradient(145deg,rgba(var(--season-rgb),.26),rgba(7,17,31,.97) 66%,rgba(var(--season-accent-rgb),.09))!important;border-color:rgba(var(--season-accent-rgb),.58)!important;transition:background 3s ease,border-color 3s ease}
      html[data-season] body :is(#mqsRoot article,#mqsRoot .mqs-card,#mz500Root .mz500-card,#mz500Root .mz500-game,#mz500Root .mz500-grid article,#omegaExpansionRoot .ox-card,#omegaExpansionRoot .ox-list>div,#megaPanel .mg-row,#dopaArcade .box,.mz-ach-card,.mz-sp-mission){background-color:rgba(var(--season-rgb),.17)!important;border-color:rgba(var(--season-accent-rgb),.33)!important;transition:background-color 3s ease,border-color 3s ease}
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
      #omegaSeasonCorner{position:fixed;right:10px;top:10px;z-index:25;pointer-events:auto;display:flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid rgba(var(--season-accent-rgb),.5);border-radius:999px;background:rgba(3,9,18,.8);color:var(--season-accent);font:800 10px/1.2 system-ui,sans-serif;letter-spacing:.06em;backdrop-filter:blur(8px);box-shadow:0 4px 18px rgba(0,0,0,.24);transition:all 2.8s ease}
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
      html[data-season="earlySpring"] .seasonal-button-ornament{color:#bbf7d0}
      html[data-season="freshGreen"] .seasonal-button-ornament{color:#bef264}
      html[data-season="earlySummer"] .seasonal-button-ornament{color:#a5f3fc}
      html[data-season="summerFestival"] .seasonal-button-ornament{color:#fcd34d}
      html[data-season="earlyAutumn"] .seasonal-button-ornament{color:#fde68a}
      html[data-season="lateAutumn"] .seasonal-button-ornament{color:#c4b5fd}
      @media(max-width:760px){.omega-season-badge{font-size:9px}#seasonalFxCanvas{opacity:.62}}
      @media(prefers-reduced-motion:reduce){#seasonalFxCanvas{opacity:.18}.seasonal-button-ornament{transition:none!important}}
      .omega-season-widget{display:inline-flex;align-items:center;justify-content:center;gap:6px;vertical-align:middle;max-width:100%;}
      #omegaWorldToolsButton{display:inline-flex;align-items:center;justify-content:center;min-width:32px;min-height:30px;padding:4px 8px;border:1px solid rgba(var(--season-accent-rgb),.58);border-radius:999px;background:rgba(4,12,24,.78);color:var(--season-accent);font:800 10px/1.1 system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 9px rgba(0,0,0,.18);}
      #omegaWorldToolsButton:hover{filter:brightness(1.18);}
      #omegaWorldToolsPanel{position:fixed;top:max(50px,calc(env(safe-area-inset-top) + 46px));right:max(10px,env(safe-area-inset-right));z-index:100020;width:min(410px,calc(100vw - 20px));max-height:min(82vh,760px);overflow:auto;overscroll-behavior:contain;padding:13px;border:1px solid rgba(var(--season-accent-rgb),.56);border-radius:16px;background:linear-gradient(145deg,rgba(10,22,38,.98),rgba(3,9,18,.985));color:#eaf5ff;box-shadow:0 18px 55px rgba(0,0,0,.55),0 0 26px rgba(var(--season-rgb),.18);backdrop-filter:blur(14px);font:500 12px/1.5 system-ui,sans-serif;}
      #omegaWorldToolsPanel[hidden]{display:none!important;}
      #omegaWorldToolsPanel .owt-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:9px;}
      #omegaWorldToolsPanel .owt-head strong{color:var(--season-accent);font-size:13px;letter-spacing:.08em;}
      #omegaWorldToolsPanel button,#omegaWorldToolsPanel input,#omegaWorldToolsPanel textarea{font:inherit;}
      #omegaWorldToolsPanel button{min-height:36px;padding:7px 10px;border:1px solid rgba(var(--season-accent-rgb),.35);border-radius:9px;background:rgba(var(--season-rgb),.2);color:#edf8ff;cursor:pointer;}
      #omegaWorldToolsPanel button:focus-visible,#omegaWorldToolsPanel input:focus-visible,#omegaWorldToolsPanel textarea:focus-visible{outline:2px solid var(--season-accent);outline-offset:2px;}
      #omegaWorldToolsPanel .owt-close{min-width:36px;min-height:34px;padding:4px 9px;}
      #omegaWorldToolsPanel .owt-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0;}
      #omegaWorldToolsPanel .owt-mode[aria-pressed="true"]{border-color:var(--season-accent);background:rgba(var(--season-rgb),.5);box-shadow:inset 0 -2px 0 var(--season-accent);}
      #omegaWorldToolsPanel .owt-cursor-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;border:1px solid rgba(var(--season-accent-rgb),.24);border-radius:11px;background:linear-gradient(110deg,rgba(var(--season-rgb),.2),rgba(4,13,25,.5));}
      #omegaWorldToolsPanel .owt-cursor-copy{display:grid;gap:2px;min-width:0;}
      #omegaWorldToolsPanel .owt-cursor-copy strong{font-size:11px;color:#eaf8ff;}
      #omegaWorldToolsPanel .owt-cursor-copy small{font-size:9px;color:#91a9be;line-height:1.4;}
      #omegaWorldToolsPanel #omegaGameCursorToggle{min-width:58px;flex:0 0 auto;font-weight:900;letter-spacing:.06em;}
      #omegaWorldToolsPanel #omegaGameCursorToggle[aria-pressed="true"]{border-color:var(--season-accent);background:rgba(var(--season-rgb),.55);color:#fff;}
      #omegaWorldToolsPanel .owt-note{margin:5px 0 10px;color:#9eb2c6;font-size:10px;}
      #omegaWorldToolsPanel .owt-sep{height:1px;margin:12px 0;background:rgba(var(--season-accent-rgb),.2);}
      #omegaWorldToolsPanel .owt-mod-toggle{width:100%;display:flex;justify-content:space-between;align-items:center;}
      #omegaModVault[hidden]{display:none!important;}
      #omegaWorldToolsPanel .owt-field{display:grid;gap:4px;margin:8px 0;color:#b8cbe0;font-size:10px;}
      #omegaWorldToolsPanel input,#omegaWorldToolsPanel textarea{width:100%;min-width:0;box-sizing:border-box;padding:8px 9px;border:1px solid #35516b;border-radius:8px;background:#061321;color:#f1f7ff;}
      #omegaWorldToolsPanel textarea{min-height:116px;resize:vertical;font:11px/1.45 ui-monospace,Consolas,monospace;tab-size:2;}
      #omegaWorldToolsPanel .owt-actions{display:flex;flex-wrap:wrap;gap:6px;margin:7px 0;}
      #omegaWorldToolsPanel .owt-list{display:grid;gap:6px;margin-top:8px;}
      #omegaWorldToolsPanel .owt-entry{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:7px;padding:8px;border:1px solid rgba(var(--season-accent-rgb),.18);border-radius:9px;background:rgba(255,255,255,.035);}
      #omegaWorldToolsPanel .owt-entry strong{display:block;overflow-wrap:anywhere;color:#edf7ff;font-size:11px;}
      #omegaWorldToolsPanel .owt-entry small{display:block;overflow-wrap:anywhere;color:#91a6ba;font-size:9px;}
      #omegaWorldToolsPanel .owt-entry-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px;}
      #omegaWorldToolsPanel .owt-entry-actions button{min-height:30px;padding:4px 7px;font-size:9px;}
      #omegaWorldToolsPanel .owt-empty{padding:12px;text-align:center;color:#91a6ba;font-size:10px;}
      #omegaNewYearCountdown{position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:100025;padding:8px 15px;border:1px solid #f7d98a;border-radius:999px;background:rgba(22,17,8,.92);color:#ffe9ad;font:900 12px/1.2 system-ui,sans-serif;letter-spacing:.12em;box-shadow:0 5px 25px #0007;pointer-events:none;}
      #omegaNewYearCelebration{position:fixed;inset:0;z-index:100015;pointer-events:none;display:grid;place-items:start center;padding:12vh 12px 12px;box-sizing:border-box;}
      #omegaNewYearCelebration .ow-ny-card{position:relative;width:min(540px,94vw);padding:19px 20px 16px;border:1px solid rgba(255,226,155,.86);border-radius:20px;text-align:center;background:radial-gradient(ellipse at 50% 0%,rgba(255,211,116,.24),transparent 66%),linear-gradient(145deg,rgba(24,22,29,.96),rgba(6,12,22,.97));color:#fff6dd;box-shadow:0 18px 70px rgba(0,0,0,.58),0 0 40px rgba(255,194,80,.22);pointer-events:auto;animation:omegaNYEnter .7s cubic-bezier(.2,.9,.25,1.15) both;}
      #omegaNewYearCelebration .ow-ny-kicker{display:block;color:#f8d88d;font-size:10px;font-weight:900;letter-spacing:.3em;}
      #omegaNewYearCelebration .ow-ny-year{display:block;margin:2px 0;font:900 clamp(34px,8vw,58px)/1 Georgia,serif;letter-spacing:.08em;color:#fff0c0;text-shadow:0 0 22px #eebc57aa;}
      #omegaNewYearCelebration .ow-ny-title{display:block;margin:6px 0;color:#f8d88d;font:900 clamp(18px,4vw,25px)/1.2 system-ui,sans-serif;letter-spacing:.12em;}
      #omegaNewYearCelebration p{margin:8px 0 12px;color:#d9d0bd;font-size:11px;}
      #omegaNewYearCelebration button{min-height:35px;padding:7px 16px;border:1px solid #c99d53;border-radius:999px;background:linear-gradient(100deg,#5d3816,#8c6428);color:#fff5d8;font-weight:800;cursor:pointer;}
      @keyframes omegaNYEnter{from{opacity:0;transform:translateY(-22px) scale(.94)}to{opacity:1;transform:translateY(0) scale(1)}}
      @keyframes omegaNYGlow{0%,100%{box-shadow:0 18px 70px rgba(0,0,0,.58),0 0 28px rgba(255,194,80,.18)}50%{box-shadow:0 18px 70px rgba(0,0,0,.58),0 0 48px rgba(255,194,80,.4)}}
      #omegaNewYearCelebration .ow-ny-card{animation:omegaNYEnter .7s cubic-bezier(.2,.9,.25,1.15) both,omegaNYGlow 2.8s ease-in-out .7s 3;}
      html[data-season="winter"] .seasonal-button-target{box-shadow:inset 0 3px 0 rgba(255,255,255,.24)!important;}
      html[data-season="autumn"] .seasonal-button-target{box-shadow:inset 0 -3px 0 rgba(220,130,55,.22)!important;}
      html[data-season="spring"] .seasonal-button-target{box-shadow:inset 0 -2px 0 rgba(116,220,115,.2)!important;}
      html[data-season="summer"] .seasonal-button-target{box-shadow:inset 0 -2px 0 rgba(83,208,242,.22)!important;}
      html[data-season="christmas"] .seasonal-button-target{box-shadow:inset 0 3px 0 rgba(245,205,126,.22)!important;}
      html[data-season="newyear"] .seasonal-button-target{box-shadow:inset 0 0 0 1px rgba(255,218,133,.28),0 0 12px rgba(250,204,21,.08)!important;}
      html[data-season="spring"] .seasonal-button-ornament{top:auto;right:auto;left:6px;bottom:2px;transform:rotate(-7deg);}
      html[data-season="summer"] .seasonal-button-ornament{top:auto;bottom:1px;right:8px;transform:none;}
      html[data-season="autumn"] .seasonal-button-ornament{top:1px;right:5px;transform:rotate(17deg);}
      body.omega-ui-comfort #seasonalFxCanvas{opacity:.35!important;}
      body.omega-ui-comfort #neonFxOverlay{opacity:.52!important;}
      body.omega-ui-comfort :is(button,.tab-trigger-button,.btn-utility,.btn-action-prestige){min-height:40px;}
      body.omega-ui-comfort :is(#omegaWorldToolsPanel,.omega-control-dock,#omega1000Panel,.mqs-box,#mz500Root .mz500-box){backdrop-filter:none!important;box-shadow:0 5px 18px rgba(0,0,0,.28)!important;}
      body.omega-ui-comfort :is(.seasonal-button-ornament,.omega-season-badge){filter:none!important;text-shadow:none!important;}
      body.omega-ui-focus #seasonalFxCanvas{opacity:.08!important;}
      body.omega-ui-focus #neonFxOverlay{opacity:.1!important;}
      body.omega-newyear-live #seasonalFxCanvas{opacity:.9!important;}
      body.omega-ui-focus :is(.seasonal-button-ornament,.omega-season-badge){filter:none!important;text-shadow:none!important;opacity:.32!important;}
      body.omega-ui-focus :is(button,.tab-trigger-button,.btn-utility,.btn-action-prestige){box-shadow:none!important;filter:none!important;}
      body.omega-ui-focus :is(.click-core-btn,.core-trigger,.tab-trigger-button){animation:none!important;transition:none!important;}
      body.omega-ui-focus :is(.column-left,.column-center,.column-right,.display-group,.tab-pane){backdrop-filter:none!important;}
      @media(max-width:600px){#omegaWorldToolsPanel{top:max(44px,calc(env(safe-area-inset-top) + 42px));right:6px;width:calc(100vw - 12px);padding:10px;}#omegaWorldToolsPanel .owt-modes{gap:4px;}#omegaWorldToolsPanel .owt-mode{padding:7px 5px;font-size:10px;}#omegaNewYearCelebration{padding-top:15vh;}}
      @media(prefers-reduced-motion:reduce){#omegaNewYearCelebration .ow-ny-card{animation:none!important}#omegaNewYearCountdown{animation:none!important}}
    `;
    document.head.appendChild(styleEl);
  }

  function buttonSymbol(){
    if(!info)return '✦';
    if(info.from!==info.to&&info.blend>.27&&info.blend<.73)return (PALETTES[info.from].icon||'✦')+' '+(PALETTES[info.to].icon||'✦');
    return (PALETTES[info.to]||PALETTES[info.id]||PALETTES.winter).icon;
  }
  function decorateButtons(roots){
    if(!document.body||!info)return;
    var selector='button:not([data-season-decor-off]),.tab-trigger-button,.btn-utility,.btn-action-prestige,.product-btn';
    var nodes=[];
    if(!roots||!roots.length){nodes=Array.prototype.slice.call(document.querySelectorAll(selector));}
    else roots.forEach(function(root){
      if(!root||root.nodeType!==1)return;
      try{if(root.matches(selector))nodes.push(root);var found=root.querySelectorAll(selector);for(var q=0;q<found.length;q++)nodes.push(found[q]);}catch(e){}
    });
    var max=uiMode==='standard'?150:90,count=0;
    for(var i=0;i<nodes.length&&count<max;i++){
      var b=nodes[i];
      if(!b||b.closest('#omega1000Panel,#mqsRoot,#mz500Root,#omegaExpansionRoot,#megaPanel,#ov5DiagnosticPanel,#omegaWorldToolsPanel'))continue;
      if(b.hidden||b.getAttribute('aria-hidden')==='true'||b.dataset.seasonDecorOff==='true')continue;
      if(b.classList.contains('seasonal-button-target'))continue;
      b.classList.add('seasonal-button-target');
      var ornament=document.createElement('span');ornament.className='seasonal-button-ornament';ornament.setAttribute('aria-hidden','true');ornament.dataset.symbol=info.id;
      ornament.textContent=buttonSymbol();b.appendChild(ornament);count++;
    }
  }
  function scheduleDecorate(roots){
    if(roots&&roots.length)decorateRoots=decorateRoots.concat(roots.slice(0,24));
    if(decorateTimer)return;
    decorateTimer=setTimeout(function(){var roots=decorateRoots;decorateRoots=[];decorateTimer=0;decorateButtons(roots.length?roots:null);},600);
  }

  function safeStorageGet(key){try{return localStorage.getItem(key);}catch(e){return null;}}
  function safeStorageSet(key,value){try{localStorage.setItem(key,String(value));return true;}catch(e){return false;}}
  function loadUiMode(){var saved=safeStorageGet(UI_MODE_KEY);setUiMode(saved==='comfort'||saved==='focus'?saved:'standard',false);}
  function setUiMode(mode,persist){
    mode=(mode==='comfort'||mode==='focus')?mode:'standard';uiMode=mode;
    if(document.body){document.body.classList.remove('omega-ui-comfort','omega-ui-focus');if(mode==='comfort')document.body.classList.add('omega-ui-comfort');if(mode==='focus')document.body.classList.add('omega-ui-focus');}
    try{
      var visualOn=window.NeonEngine&&window.NeonEngine.state&&window.NeonEngine.state.on;
      if(visualOn){
        var visualKeys=['sparks','rings','toastPop','paletteCycle','constellation'];
        if(mode==='focus'){
          if(!neonVisualModeSnapshot){neonVisualModeSnapshot={};visualKeys.forEach(function(k){if(Object.prototype.hasOwnProperty.call(visualOn,k))neonVisualModeSnapshot[k]=visualOn[k];});}
          visualKeys.forEach(function(k){if(Object.prototype.hasOwnProperty.call(visualOn,k))visualOn[k]=false;});
        }else if(neonVisualModeSnapshot){visualKeys.forEach(function(k){if(Object.prototype.hasOwnProperty.call(neonVisualModeSnapshot,k))visualOn[k]=neonVisualModeSnapshot[k];});neonVisualModeSnapshot=null;}
      }
    }catch(e){}
    if(persist!==false)safeStorageSet(UI_MODE_KEY,mode);
    if(toolsPanel){toolsPanel.querySelectorAll('[data-ui-mode]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.uiMode===mode));});}
    resetParticles();if(mode==='focus'&&!celebrationUntil)stopFrameLoop();else startFrameLoop();
  }
  function installWorldToolsButton(){
    if(!document.body)return;
    var badge=document.getElementById('omegaSeasonBadge');
    if(!badge)return;
    var host=badge.parentNode;if(!host)return;
    if(document.getElementById('omegaWorldToolsButton'))return;
    var btn=document.createElement('button');btn.type='button';btn.id='omegaWorldToolsButton';toolsButton=btn;btn.dataset.seasonDecorOff='true';btn.textContent='⚙ UI';btn.title='表示モード・MODコード保管庫';btn.setAttribute('aria-haspopup','dialog');btn.setAttribute('aria-expanded','false');
    btn.addEventListener('click',function(){buildWorldToolsPanel();if(!toolsPanel)return;toolsPanel.hidden=!toolsPanel.hidden;btn.setAttribute('aria-expanded',String(!toolsPanel.hidden));if(!toolsPanel.hidden){var close=toolsPanel.querySelector('.owt-close');if(close)close.focus();}});
    host.appendChild(btn);
  }
  function readModEntries(){
    if(modEntriesCache)return modEntriesCache;
    try{var raw=safeStorageGet(MOD_VAULT_KEY);var parsed=raw?JSON.parse(raw):[];modEntriesCache=Array.isArray(parsed)?parsed.filter(function(x){return x&&typeof x==='object'&&typeof x.code==='string';}).slice(0,60):[];}
    catch(e){modEntriesCache=[];}
    return modEntriesCache;
  }
  function persistModEntries(entries){
    var clean=entries.slice(0,60),json=JSON.stringify(clean);
    if(json.length>1200000)return false;
    if(!safeStorageSet(MOD_VAULT_KEY,json))return false;
    modEntriesCache=clean;return true;
  }
  function renderModEntries(query){
    if(!toolsPanel)return;
    var list=toolsPanel.querySelector('#omegaModVaultList');if(!list)return;list.textContent='';
    var q=String(query||'').trim().toLowerCase();var entries=readModEntries().filter(function(x){return !q||(x.name+' '+(x.note||'')+' '+x.code).toLowerCase().indexOf(q)!==-1;});
    if(!entries.length){var empty=document.createElement('div');empty.className='owt-empty';empty.textContent='保存したMODコードはありません。名前とコードを入力して保存できます。';list.appendChild(empty);return;}
    entries.forEach(function(entry){
      var row=document.createElement('div');row.className='owt-entry';var desc=document.createElement('div');var name=document.createElement('strong');name.textContent=entry.name||'名前なし';var note=document.createElement('small');note.textContent=(entry.note||'メモなし')+' · '+(entry.updatedAt?new Date(entry.updatedAt).toLocaleDateString():'');desc.appendChild(name);desc.appendChild(note);
      var actions=document.createElement('div');actions.className='owt-entry-actions';
      function action(label,handler){var b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',handler);actions.appendChild(b);}
      action('欄へ',function(){var input=document.getElementById('modCodeInput');if(input){input.value=entry.code;input.focus();input.scrollIntoView({behavior:uiMode==='focus'?'auto':'smooth',block:'center'});showToolsMessage('既存のMOD入力欄へ読み込みました。内容を確認してから適用してください。');}else{copyText(entry.code).then(function(ok){showToolsMessage(ok?'MODコードをコピーしました。':'コピーできませんでした。');});}});
      action('コピー',function(){copyText(entry.code).then(function(ok){showToolsMessage(ok?'コードをコピーしました。':'コピーできませんでした。');});});
      action('削除',function(){if(!confirm('「'+(entry.name||'名前なし')+'」を削除しますか？'))return;var next=readModEntries().filter(function(x){return x.id!==entry.id;});if(persistModEntries(next))renderModEntries(toolsPanel.querySelector('#omegaModSearch').value);else showToolsMessage('保存領域に書き込めませんでした。');});
      row.appendChild(desc);row.appendChild(actions);list.appendChild(row);
    });
  }
  function copyText(value){
    value=String(value||'');
    if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(value).then(function(){return true;}).catch(function(){return false;});
    try{var t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();var ok=document.execCommand('copy');t.remove();return Promise.resolve(ok);}catch(e){return Promise.resolve(false);}
  }
  function showToolsMessage(message){if(!toolsPanel)return;var status=toolsPanel.querySelector('#omegaToolsStatus');if(status)status.textContent=message;}
  function exportModEntries(){
    var blob=new Blob([JSON.stringify({format:'OMEGA-MOD-VAULT',version:1,entries:readModEntries()},null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download='omega-mod-code-vault.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToolsMessage('MODコード保管庫を書き出しました。');
  }
  function importModFile(file){
    if(!file)return;var reader=new FileReader();reader.onload=function(){try{var parsed=JSON.parse(String(reader.result||''));var list=Array.isArray(parsed)?parsed:(parsed&&Array.isArray(parsed.entries)?parsed.entries:null);if(!list)throw new Error('形式が違います');var merged=readModEntries().slice();list.slice(0,60).forEach(function(x){if(!x||typeof x.code!=='string')return;var id=String(x.id||('import-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)));if(merged.some(function(e){return e.id===id;}))id=id+'-'+merged.length;merged.unshift({id:id,name:String(x.name||'インポートしたMOD').slice(0,80),note:String(x.note||'').slice(0,300),code:x.code.slice(0,80000),updatedAt:Date.now()});});if(!persistModEntries(merged))throw new Error('保存容量を超えました');renderModEntries('');showToolsMessage('MODコードをインポートしました。');}catch(e){showToolsMessage('インポート失敗：'+(e.message||e));}};reader.readAsText(file);}
  function buildWorldToolsPanel(){
    if(toolsPanel&&toolsPanel.isConnected)return toolsPanel;
    toolsPanel=document.createElement('section');toolsPanel.id='omegaWorldToolsPanel';toolsPanel.hidden=true;toolsPanel.setAttribute('role','dialog');toolsPanel.setAttribute('aria-modal','false');toolsPanel.setAttribute('aria-label','表示設定とMODコード保管庫');
    toolsPanel.innerHTML='<div class="owt-head"><strong>WORLD TOOLS / 快適設定</strong><button class="owt-close" type="button" aria-label="閉じる">✕</button></div><div>表示モード</div><div class="owt-modes"><button class="owt-mode" type="button" data-ui-mode="standard">標準</button><button class="owt-mode" type="button" data-ui-mode="comfort">やさしい</button><button class="owt-mode" type="button" data-ui-mode="focus">集中</button></div><p class="owt-note" id="omegaToolsModeNote">標準：季節の演出と通常のゲーム表示。</p><div class="owt-cursor-row"><div class="owt-cursor-copy"><strong>◇ OMEGA専用カーソル</strong><small>軽量SVG / 外部画像・常時アニメーションなし</small></div><button id="omegaGameCursorToggle" type="button" aria-pressed="true">ON</button></div><p class="owt-note">タッチ端末では標準カーソル表示を維持します。</p><div class="owt-sep"></div><button class="owt-mod-toggle" type="button" id="omegaModVaultToggle" aria-expanded="false"><span>🧩 MODコード保管庫</span><span>＋</span></button><section id="omegaModVault" hidden><label class="owt-field">MOD名<input id="omegaModName" maxlength="80" placeholder="例：表示拡張 MOD"></label><label class="owt-field">メモ（任意）<input id="omegaModNote" maxlength="300" placeholder="用途・必要なバージョンなど"></label><label class="owt-field">読み込みコード<textarea id="omegaModCode" spellcheck="false" placeholder="// MODの読み込みコードを保存\n// 保存後、必要なときに既存のMOD入力欄へ読み込めます"></textarea></label><div class="owt-actions"><button type="button" id="omegaModSave">コードを保存</button><button type="button" id="omegaModExport">書き出し</button><button type="button" id="omegaModImportButton">読み込み</button><input type="file" id="omegaModImportFile" accept=".json,application/json" hidden></div><label class="owt-field">保存済みコードを検索<input id="omegaModSearch" type="search" placeholder="名前・メモ・コードで検索"></label><div class="owt-list" id="omegaModVaultList"></div><p class="owt-note">コードはこのブラウザ内に保存されます。自動実行はしません。読み込み後に内容を確認してから、ゲームのMOD入力欄で適用してください。</p></section><div class="owt-note" id="omegaToolsStatus" role="status" aria-live="polite">設定はこのブラウザに保存されます。</div>';
    document.body.appendChild(toolsPanel);
    toolsPanel.querySelector('.owt-close').addEventListener('click',function(){toolsPanel.hidden=true;if(toolsButton)toolsButton.setAttribute('aria-expanded','false');});
    toolsPanel.querySelectorAll('[data-ui-mode]').forEach(function(b){b.addEventListener('click',function(){setUiMode(b.dataset.uiMode,true);var notes={standard:'標準：季節の演出と通常のゲーム表示。',comfort:'やさしい：動きと光を抑え、タップ領域を広げます。',focus:'集中：背景アニメーションと強い装飾を抑え、操作に集中できます。'};toolsPanel.querySelector('#omegaToolsModeNote').textContent=notes[uiMode];showToolsMessage('表示モードを「'+b.textContent+'」にしました。');});});
    var cursorToggle=toolsPanel.querySelector('#omegaGameCursorToggle');
    function syncGameCursorToggle(){var api=window.MZGameCursor,enabled=!!(api&&api.isEnabled());cursorToggle.setAttribute('aria-pressed',String(enabled));cursorToggle.textContent=enabled?'ON':'OFF';cursorToggle.title=enabled?'OMEGA専用カーソルを使用中':'システム標準カーソルを使用中';}
    syncGameCursorToggle();
    cursorToggle.addEventListener('click',function(){var api=window.MZGameCursor;if(!api){showToolsMessage('専用カーソルを読み込めませんでした。');return;}var enabled=api.toggle();syncGameCursorToggle();showToolsMessage(enabled?'OMEGA専用カーソルをONにしました。':'システム標準カーソルに戻しました。');});
    var toggle=toolsPanel.querySelector('#omegaModVaultToggle'),vault=toolsPanel.querySelector('#omegaModVault');toggle.addEventListener('click',function(){vault.hidden=!vault.hidden;toggle.setAttribute('aria-expanded',String(!vault.hidden));toggle.lastElementChild.textContent=vault.hidden?'＋':'−';if(!vault.hidden)renderModEntries('');});
    toolsPanel.querySelector('#omegaModSave').addEventListener('click',function(){var name=toolsPanel.querySelector('#omegaModName').value.trim(),note=toolsPanel.querySelector('#omegaModNote').value.trim(),code=toolsPanel.querySelector('#omegaModCode').value;if(!name||!code.trim()){showToolsMessage('MOD名と読み込みコードを入力してください。');return;}if(code.length>80000){showToolsMessage('1件あたり80,000文字以内にしてください。');return;}var list=readModEntries().slice();list.unshift({id:'mod-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name:name,note:note,code:code,updatedAt:Date.now()});if(!persistModEntries(list)){showToolsMessage('保存できませんでした。件数や容量を減らしてください。');return;}toolsPanel.querySelector('#omegaModName').value='';toolsPanel.querySelector('#omegaModNote').value='';toolsPanel.querySelector('#omegaModCode').value='';renderModEntries(toolsPanel.querySelector('#omegaModSearch').value);showToolsMessage('MODコードを保存しました。');});
    toolsPanel.querySelector('#omegaModExport').addEventListener('click',exportModEntries);
    toolsPanel.querySelector('#omegaModImportButton').addEventListener('click',function(){toolsPanel.querySelector('#omegaModImportFile').click();});
    toolsPanel.querySelector('#omegaModImportFile').addEventListener('change',function(e){importModFile(e.target.files&&e.target.files[0]);e.target.value='';});
    toolsPanel.querySelector('#omegaModSearch').addEventListener('input',function(e){renderModEntries(e.target.value);});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&toolsPanel&&!toolsPanel.hidden){toolsPanel.hidden=true;if(toolsButton)toolsButton.setAttribute('aria-expanded','false');}});
    setUiMode(uiMode,false);var modeNotes={standard:'標準：季節の演出と通常のゲーム表示。',comfort:'やさしい：動きと光を抑え、タップ領域を広げます。',focus:'集中：背景アニメーションと強い装飾を抑え、操作に集中できます。'};toolsPanel.querySelector('#omegaToolsModeNote').textContent=modeNotes[uiMode];return toolsPanel;
  }
  function nextNewYear(){var n=new Date();return new Date(n.getFullYear()+1,0,1,0,0,0,0);}
  function pageYearKey(year){return 'omega_newyear_seen_'+year+'_'+String(location.pathname||'/').replace(/[^a-z0-9]/gi,'_').slice(-90);}
  function showCountdown(target){
    countdownTarget=target.getTime();var node=document.getElementById('omegaNewYearCountdown');if(!node){node=document.createElement('div');node.id='omegaNewYearCountdown';document.body.appendChild(node);} 
    function tick(){var left=Math.max(0,Math.ceil((countdownTarget-Date.now())/1000));if(left>0){node.textContent='✨ NEW YEAR IN '+left+' ✨';return;}clearInterval(countdownTimer);countdownTimer=0;node.remove();fireNewYearCelebration(target.getFullYear());}
    if(countdownTimer)clearInterval(countdownTimer);tick();countdownTimer=setInterval(tick,250);
  }
  function checkNewYearOnArrival(){
    var d=new Date();if(d.getMonth()===0&&d.getDate()===1){fireNewYearCelebration(d.getFullYear());return;}
    if(d.getMonth()===11&&d.getDate()===31){var t=new Date(d.getFullYear()+1,0,1,0,0,0,0);if(t.getTime()-d.getTime()<=10000&&t.getTime()>d.getTime())showCountdown(t);}
  }
  function scheduleCalendarWake(){
    if(calendarTimer)clearTimeout(calendarTimer);var now=new Date(),wake=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,0,0);
    if(now.getMonth()===11&&now.getDate()===31){var countStart=new Date(now.getFullYear(),11,31,23,59,50,0);if(countStart>now)wake=countStart;}
    var delay=Math.max(40,wake.getTime()-now.getTime());calendarTimer=setTimeout(function(){var d=new Date();if(d.getMonth()===11&&d.getDate()===31){var target=new Date(d.getFullYear()+1,0,1,0,0,0,0);if(target.getTime()-d.getTime()<=10000)showCountdown(target);}if(d.getMonth()===0&&d.getDate()===1)fireNewYearCelebration(d.getFullYear());updateCalendar();scheduleCalendarWake();},Math.min(delay,2147000000));
  }
  function fireNewYearCelebration(year){
    year=Number(year)||new Date().getFullYear();if(!document.body)return;
    var key=pageYearKey(year);if(safeStorageGet(key)==='1')return;
    safeStorageSet(key,'1');if(countdownTimer){clearInterval(countdownTimer);countdownTimer=0;}var count=document.getElementById('omegaNewYearCountdown');if(count)count.remove();
    var old=document.getElementById('omegaNewYearCelebration');if(old)old.remove();
    var banner=document.createElement('div');banner.id='omegaNewYearCelebration';banner.innerHTML='<section class="ow-ny-card" role="status" aria-live="polite"><span class="ow-ny-kicker">A NEW COSMIC CHAPTER BEGINS</span><strong class="ow-ny-year">'+year+'</strong><span class="ow-ny-title">HAPPY NEW YEAR ✨</span><p>新しい一年が始まりました。最高の一年と、無限の進化を！</p><button type="button" id="omegaNYClose">祝賀演出を閉じる</button></section>';document.body.appendChild(banner);
    banner.querySelector('#omegaNYClose').addEventListener('click',function(){banner.remove();});
    document.body.classList.add('omega-newyear-live');celebrationUntil=performance.now()+8500;nextFireworkAt=0;fireworks=[];spawnFireworkBurst(width*.5||window.innerWidth*.5,height*.28||window.innerHeight*.28);startFrameLoop();
    if(celebrationTimer)clearTimeout(celebrationTimer);celebrationTimer=setTimeout(function(){if(banner.isConnected)banner.remove();document.body.classList.remove('omega-newyear-live');celebrationTimer=0;},12500);
    try{window.dispatchEvent(new CustomEvent('omega:newyear',{detail:{year:year}}));}catch(e){}
  }

  function particleCount(){
    if(reduced||uiMode==='focus'||window.isLightweightMode===true||window.renderPreset==='low'||window.renderPreset==='hell')return uiMode==='focus'?0:7;
    if(uiMode==='comfort')return clamp(Math.round((width*height)/65000),7,15);
    return clamp(Math.round((width*height)/43000),12,34);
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
  function drawRain(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(.16);ctx.globalAlpha=p.alpha*.58;ctx.strokeStyle=p.color;ctx.lineWidth=Math.max(.7,p.size*.2);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-p.size*1.5);ctx.lineTo(-p.size*.35,p.size*1.5);ctx.stroke();ctx.restore();}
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
    if(['earlySpring','spring','freshGreen'].indexOf(info.id)!==-1||['earlySpring','spring','freshGreen'].indexOf(info.from)!==-1||['earlySpring','spring','freshGreen'].indexOf(info.to)!==-1)drawSpringGround(now);
    if(['summer','summerFestival','earlySummer'].indexOf(info.id)!==-1||['summer','summerFestival','earlySummer'].indexOf(info.from)!==-1||['summer','summerFestival','earlySummer'].indexOf(info.to)!==-1){
      var amp=height*.013,base=height*.91;
      for(var w=0;w<4;w++){ctx.beginPath();for(var x=0;x<=width;x+=10){var y=base+w*height*.022+Math.sin(x*.011+now*.00042+w*1.3)*amp;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='rgba(94,211,255,'+(.19-w*.032)+')';ctx.lineWidth=1.2+w*.35;ctx.stroke();}
      for(var h=0;h<4;h++){var hy=height*(.15+h*.1)+Math.sin(now*.0003+h)*9;ctx.beginPath();ctx.moveTo(0,hy);ctx.bezierCurveTo(width*.25,hy-7,width*.55,hy+7,width,hy-2);ctx.strokeStyle='rgba(255,213,130,.08)';ctx.lineWidth=2.4;ctx.stroke();}
      ctx.fillStyle='rgba(255,210,120,.08)';ctx.beginPath();ctx.arc(width*.86,height*.13,Math.min(width,height)*.045,0,Math.PI*2);ctx.fill();
    }
    if(info.id==='earlySummer'||info.from==='earlySummer'||info.to==='earlySummer'){
      var rainGlow=ctx.createLinearGradient(0,0,0,height);rainGlow.addColorStop(0,'rgba(93,196,210,.075)');rainGlow.addColorStop(1,'rgba(12,45,70,.12)');ctx.fillStyle=rainGlow;ctx.fillRect(0,0,width,height);
    }
    if(info.id==='summerFestival'||info.from==='summerFestival'||info.to==='summerFestival'){
      ctx.beginPath();ctx.moveTo(0,34);ctx.bezierCurveTo(width*.22,64,width*.4,13,width*.58,35);ctx.bezierCurveTo(width*.76,56,width*.9,18,width,34);ctx.strokeStyle='rgba(255,204,126,.42)';ctx.lineWidth=1.8;ctx.stroke();
      var lanterns=Math.max(6,Math.floor(width/150));for(var li=0;li<lanterns;li++){var lx=(li+.5)/lanterns*width,ly=38+Math.sin(li*.9)*9;ctx.globalAlpha=.48+.2*Math.sin(now*.0018+li);ctx.fillStyle=li%2?'#fca5a5':'#fcd34d';ctx.shadowBlur=11;ctx.shadowColor=ctx.fillStyle;ctx.fillRect(lx-4,ly-5,8,13);ctx.shadowBlur=0;}ctx.globalAlpha=1;
    }
    if(info.id==='christmas'||info.to==='christmas'||info.from==='christmas'||info.to==='newyear'){
      ctx.beginPath();ctx.moveTo(0,16);ctx.bezierCurveTo(width*.22,42,width*.38,2,width*.58,24);ctx.bezierCurveTo(width*.76,42,width*.88,8,width,23);ctx.strokeStyle='rgba(104,180,126,.42)';ctx.lineWidth=2.5;ctx.stroke();
      var bulbs=Math.max(8,Math.floor(width/82));for(var b=0;b<bulbs;b++){var bx=(b/(bulbs-1))*width,by=20+Math.sin(b*.85)*10;ctx.beginPath();ctx.arc(bx,by,2.5,0,Math.PI*2);ctx.fillStyle=['#fca5a5','#fcd34d','#86efac','#93c5fd'][b%4];ctx.globalAlpha=.5+.3*Math.sin(now*.002+b);ctx.shadowBlur=9;ctx.shadowColor=ctx.fillStyle;ctx.fill();ctx.shadowBlur=0;}ctx.globalAlpha=1;
    }
    if(info.isNewYear||info.to==='newyear'){
      for(var s=0;s<5;s++){var sx=(s%2===0?width*(.08+s*.025):width*(.92-s*.025)),sy=height*(s<2?.16:.69),pulse=(Math.sin(now*.0012+s*1.8)+1)/2;ctx.globalAlpha=.15+.22*pulse;ctx.strokeStyle='#fbdc91';ctx.lineWidth=1.2;for(var r=0;r<10;r++){var a=r*Math.PI/5+now*.00012;ctx.beginPath();ctx.moveTo(sx+Math.cos(a)*4,sy+Math.sin(a)*4);ctx.lineTo(sx+Math.cos(a)*(15+pulse*15),sy+Math.sin(a)*(15+pulse*15));ctx.stroke();}}ctx.globalAlpha=1;
    }
  }
  function drawFireworks(now){
    if(!celebrationUntil||!ctx)return;
    if(now>=nextFireworkAt&&now<celebrationUntil){
      spawnFireworkBurst(width*(.16+Math.random()*.68),height*(.12+Math.random()*.43));
      nextFireworkAt=now+(uiMode==='standard'?540:uiMode==='comfort'?850:1200);
    }
    ctx.save();ctx.globalCompositeOperation='lighter';
    var keep=[];
    for(var i=0;i<fireworks.length;i++){
      var p=fireworks[i];p.x+=p.vx;p.y+=p.vy;p.vy+=.026;p.vx*=.992;p.vy*=.992;p.life--;
      if(p.life<=0)continue;
      keep.push(p);ctx.globalAlpha=Math.max(0,p.life/p.maxLife)*.86;ctx.strokeStyle=p.color;ctx.lineWidth=p.size*.55;
      ctx.beginPath();ctx.moveTo(p.x-p.vx*1.7,p.y-p.vy*1.7);ctx.lineTo(p.x,p.y);ctx.stroke();
      if(p.size>1.5){ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size*.55,0,Math.PI*2);ctx.fill();}
    }
    fireworks=keep;ctx.restore();
  }
  function spawnFireworkBurst(x,y){
    var count=uiMode==='standard'?48:uiMode==='comfort'?28:14;
    var colors=['#ffe49b','#fff5d4','#f8bb58','#fca5a5','#86efac','#93c5fd','#d8b4fe'];
    var color=colors[Math.floor(Math.random()*colors.length)];
    for(var i=0;i<count;i++){
      var a=(Math.PI*2*i/count)+(Math.random()-.5)*.12,speed=1.1+Math.random()*(uiMode==='standard'?3.2:2.2);
      fireworks.push({x:x,y:y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:38+Math.random()*28,maxLife:66,size:.7+Math.random()*1.6,color:Math.random()<.24?colors[Math.floor(Math.random()*colors.length)]:color});
    }
    if(fireworks.length>260)fireworks.splice(0,fireworks.length-260);
  }
  function frame(now){
    rafId=0;
    if(document.hidden||!ctx)return;
    if(uiMode==='focus'&&!celebrationUntil)return;
    var fps=reduced?10:(uiMode==='standard'?28:uiMode==='comfort'?18:12),interval=1000/fps;
    if(now-lastFrame<interval){rafId=requestAnimationFrame(frame);return;}
    var dt=Math.min(2,(now-lastFrame||interval)/interval);lastFrame=now;
    ctx.clearRect(0,0,width,height);drawEnvironment(now);
    for(var i=0;i<particles.length;i++){
      var p=particles[i];p.phase+=.025*dt;p.rot+=p.vr*dt;p.x+=p.vx*dt+Math.sin(p.phase)*p.drift*.32*dt;
      if(p.kind==='spark')p.y-=p.vy*.45*dt;else p.y+=p.vy*dt;
      if(p.x<-20)p.x=width+20;if(p.x>width+20)p.x=-20;
      if(p.y>height+24){p.y=-20;p.x=Math.random()*width;p.kind=chooseKind();p.color=randomColor();}
      if(p.y<-28){p.y=height+10;p.x=Math.random()*width;}
      if(p.kind==='petal')drawPetal(p);else if(p.kind==='leaf')drawLeaf(p);else if(p.kind==='spark')drawSpark(p);else if(p.kind==='sea')drawSeaGlint(p);else if(p.kind==='rain')drawRain(p);else drawSnow(p);
    }
    drawFireworks(now);
    if(celebrationUntil&&performance.now()>=celebrationUntil){celebrationUntil=0;fireworks=[];if(uiMode==='focus'){ctx.clearRect(0,0,width,height);return;}}
    rafId=requestAnimationFrame(frame);
  }
  function startFrameLoop(){if(!ctx||document.hidden||rafId)return;if(uiMode==='focus'&&!celebrationUntil)return;lastFrame=0;rafId=requestAnimationFrame(frame);}
  function stopFrameLoop(){if(rafId){cancelAnimationFrame(rafId);rafId=0;}if(ctx&&uiMode==='focus'&&!celebrationUntil)ctx.clearRect(0,0,width,height);}

  function updateCalendar(){
    var next=getSeasonInfo(new Date()),sig=signature(next);
    if(sig!==lastThemeSignature){lastThemeSignature=sig;applyTheme(next);}
    if(next.isNewYear&&next.year!==lastKnownYear){lastKnownYear=next.year;fireNewYearCelebration(next.year);}
  }

  function init(){
    if(!document.body||!document.head)return;
    makeStyle();reduced=!!(mediaReduce&&mediaReduce.matches);loadUiMode();
    // Apply the visual palette even if canvas rendering is unavailable.
    updateCalendar();
    canvas=document.createElement('canvas');canvas.id='seasonalFxCanvas';canvas.setAttribute('aria-hidden','true');document.body.insertBefore(canvas,document.body.firstChild||null);
    try{ctx=canvas.getContext('2d',{alpha:true,desynchronized:true});}catch(e){ctx=null;}
    if(!ctx){canvas.remove();canvas=null;}else{resize();startFrameLoop();}
    installWorldToolsButton();buildWorldToolsPanel();checkNewYearOnArrival();scheduleCalendarWake();
    window.addEventListener('resize',resize,{passive:true});
    document.addEventListener('visibilitychange',function(){
      if(!document.hidden){lastFrame=0;updateCalendar();checkNewYearOnArrival();scheduleCalendarWake();startFrameLoop();}
      else stopFrameLoop();
    });
    if(mediaReduce&&mediaReduce.addEventListener)mediaReduce.addEventListener('change',function(e){reduced=!!e.matches;resetParticles();if(reduced)stopFrameLoop();else startFrameLoop();});
    // Smooth seasonal interpolation is refreshed once per minute; New Year itself is separately scheduled at local midnight.
    setInterval(updateCalendar,60000);
    if(window.MutationObserver){
      observer=new MutationObserver(function(records){
        var roots=[];
        for(var i=0;i<records.length;i++){
          var added=records[i].addedNodes;
          for(var j=0;j<added.length;j++){
            var n=added[j];
            if(n.nodeType===1&&!(n.classList&&n.classList.contains('seasonal-button-ornament'))){
              if(n.matches&&n.matches('button,.tab-trigger-button,.btn-utility,.btn-action-prestige,.product-btn') || (n.querySelector&&n.querySelector('button,.tab-trigger-button,.btn-utility,.btn-action-prestige,.product-btn')))roots.push(n);
            }
          }
        }
        if(roots.length)scheduleDecorate(roots);
      });
      observer.observe(document.body,{childList:true,subtree:true});
    }
    scheduleDecorate();
  }
  window.OMEGASeasonal={getInfo:function(){return info||getSeasonInfo(new Date());},getInfoForDate:function(date){return getSeasonInfo(date instanceof Date?date:new Date(date));},refresh:updateCalendar,decorate:decorateButtons,setUiMode:setUiMode,getUiMode:function(){return uiMode;},celebrateNewYear:fireNewYearCelebration,openTools:function(){buildWorldToolsPanel();if(toolsPanel){toolsPanel.hidden=false;var toggle=toolsPanel.querySelector('#omegaModVaultToggle'),vault=toolsPanel.querySelector('#omegaModVault');if(vault&&vault.hidden){vault.hidden=false;if(toggle){toggle.setAttribute('aria-expanded','true');toggle.lastElementChild.textContent='−';}renderModEntries('');}if(toolsButton)toolsButton.setAttribute('aria-expanded','true');}}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
