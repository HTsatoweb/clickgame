/* OMEGA Seasonal Chronicle — monthly events, collections, annual records and rare events.
   Adds a sidecar save only; does not change the main game save schema or core progression loop. */
(function OMEGASeasonalChronicle(){
  'use strict';
  if (window.__OMEGA_SEASONAL_CHRONICLE_V1__) return;
  window.__OMEGA_SEASONAL_CHRONICLE_V1__ = true;

  var STORAGE_KEY = 'omega_seasonal_chronicle_v1';
  var MONTHS = [
    {id:'newyear', month:1, short:'JAN', name:'NEW YEAR', ja:'新年の祝祭', range:'1月1日〜7日', icon:'🎆', desc:'金色・赤・白の祝祭。年号入りの記念メダル、花火、紙吹雪、新年ミッション。', accent:'#f6cb66', rgb:[126,83,31], unlock:'1月1日〜7日に訪問'},
    {id:'winter', month:2, short:'FEB', name:'WINTER', ja:'氷晶の冬', range:'1月8日〜2月末', icon:'❄️', desc:'氷青色と銀色。静かな雪、霜の結晶、凍てつく光の演出。', accent:'#b9e7ff', rgb:[54,106,157], unlock:'冬イベント期間に訪問'},
    {id:'early-spring', month:3, short:'MAR', name:'EARLY SPRING', ja:'春の目覚め', range:'3月', icon:'🌱', desc:'雪解けと芽吹き。緑が少しずつ増え、桜のつぼみが開き始める。', accent:'#9fe5a1', rgb:[61,128,87], unlock:'3月に訪問'},
    {id:'spring', month:4, short:'APR', name:'SPRING', ja:'桜の春', range:'4月（5月は新緑へ）', icon:'🌸', desc:'桜色と若葉。花びら、蝶、草花、春限定コレクション。', accent:'#ffb9d5', rgb:[145,80,111], unlock:'4月または5月に訪問'},
    {id:'fresh-green', month:5, short:'MAY', name:'FRESH GREEN', ja:'新緑の季節', range:'5月', icon:'🍃', desc:'透明感のある新緑。木漏れ日と風に揺れる若葉。', accent:'#a8ed9b', rgb:[49,118,80], unlock:'5月に訪問'},
    {id:'early-summer', month:6, short:'JUN', name:'EARLY SUMMER', ja:'雨音と紫陽花', range:'6月', icon:'☔', desc:'青緑と水色。雨粒、水滴、紫陽花、濡れたガラスのようなボタン。', accent:'#9adcf0', rgb:[39,105,123], unlock:'6月に訪問'},
    {id:'summer', month:7, short:'JUL', name:'SUMMER', ja:'青い海と太陽', range:'7月', icon:'🌊', desc:'海の波、水面反射、太陽光、熱気の揺らぎ。', accent:'#8ce7ff', rgb:[20,105,151], unlock:'7月または8月に訪問'},
    {id:'summer-festival', month:8, short:'AUG', name:'SUMMER FESTIVAL', ja:'夏祭りの夜', range:'8月', icon:'🏮', desc:'夜空の花火、提灯、星明かり。夏祭り限定コレクション。', accent:'#ffd28a', rgb:[105,61,105], unlock:'8月に訪問'},
    {id:'early-autumn', month:9, short:'SEP', name:'EARLY AUTUMN', ja:'秋の気配', range:'9月', icon:'🍃', desc:'緑から黄・橙へ。風に揺れる葉と秋の収穫イベント。', accent:'#f0c57b', rgb:[125,94,50], unlock:'9月に訪問'},
    {id:'autumn', month:10, short:'OCT', name:'AUTUMN', ja:'紅葉の森', range:'10月〜11月', icon:'🍂', desc:'赤・橙・金色。舞い落ちる葉、深い森、紅葉コレクション。', accent:'#ffc078', rgb:[139,74,42], unlock:'10月または11月に訪問'},
    {id:'late-autumn', month:11, short:'NOV', name:'AUTUMN NIGHT', ja:'秋夜の星空', range:'11月', icon:'🌌', desc:'琥珀色の灯りと澄んだ夜空。星屑がゆっくり流れる。', accent:'#c4b2ff', rgb:[76,69,125], unlock:'11月に訪問'},
    {id:'christmas', month:12, short:'DEC', name:'CHRISTMAS', ja:'クリスマス', range:'12月', icon:'🎄', desc:'赤・緑・金色。イルミネーション、雪、ツリー、12月25日イベント、年末カウントダウン。', accent:'#f3d18a', rgb:[75,105,78], unlock:'12月に訪問'},
    {id:'omega', month:0, short:'Ω', name:'OMEGA EVENT', ja:'OMEGA星域', range:'超低確率・期間限定', icon:'🌌', desc:'通常の季節イベントとは異なる、極めて珍しい深宇宙イベント。', accent:'#d2a5ff', rgb:[77,47,128], unlock:'OMEGAリフトを発見して受け取る'}
  ];
  var SEASONS = [
    {id:'winter', name:'冬', icon:'❄️', months:[12,1,2]},
    {id:'spring', name:'春', icon:'🌸', months:[3,4,5]},
    {id:'summer', name:'夏', icon:'🌊', months:[6,7,8]},
    {id:'autumn', name:'秋', icon:'🍁', months:[9,10,11]}
  ];
  var RARE_EVENTS = [
    {id:'omega-rift', name:'OMEGA RIFT', icon:'🌌', probability:'0.08%', threshold:0.0008, desc:'空間の裂け目からOMEGA星域が出現。限定背景とOMEGAバッジを獲得できます。', rewardSeconds:180, theme:'omega'},
    {id:'gold-comet', name:'GOLDEN COMET', icon:'☄️', probability:'0.52%', threshold:0.006, desc:'黄金の彗星が横切る特別な夜。エネルギーキャッシュが届きます。', rewardSeconds:90, theme:'late-autumn'},
    {id:'energy-overdrive', name:'ENERGY OVERDRIVE', icon:'⚡', probability:'1.2%', threshold:0.018, desc:'エネルギー流量が一時的に急上昇。生産量に応じたボーナスを受け取れます。', rewardSeconds:60, theme:'summer'},
    {id:'aurora-gate', name:'AURORA GATE', icon:'✨', probability:'1.2%', threshold:0.03, desc:'オーロラの門が開く幻想的な現象。限定オーロラ背景をコレクションに追加。', rewardSeconds:45, theme:'winter'}
  ];
  var activeTab = 'today', panel = null, content = null, trigger = null, toastTimer = 0, selectedYear = new Date().getFullYear();
  var state = loadState();

  function freshState(){return {version:1, years:{}, themeMode:'auto', favoriteTheme:'', unlockedThemes:{}, rareDaily:{}, rareHistory:[]};}
  function safeGet(key){try{return localStorage.getItem(key);}catch(e){return null;}}
  function safeSet(key,value){try{localStorage.setItem(key,value);return true;}catch(e){return false;}}
  function loadState(){
    var parsed=null;try{parsed=JSON.parse(safeGet(STORAGE_KEY)||'null');}catch(e){}
    var s=parsed&&typeof parsed==='object'?parsed:freshState();
    if(!s.years||typeof s.years!=='object')s.years={};
    if(!s.unlockedThemes||typeof s.unlockedThemes!=='object')s.unlockedThemes={};
    if(!s.rareDaily||typeof s.rareDaily!=='object')s.rareDaily={};
    if(!Array.isArray(s.rareHistory))s.rareHistory=[];
    if(s.themeMode!=='auto'&&typeof s.themeMode!=='string')s.themeMode='auto';
    if(typeof s.favoriteTheme!=='string')s.favoriteTheme='';
    return s;
  }
  function saveState(){
    var years=Object.keys(state.years).sort();while(years.length>20){delete state.years[years.shift()];}
    var rareKeys=Object.keys(state.rareDaily).sort();while(rareKeys.length>120){delete state.rareDaily[rareKeys.shift()];}
    state.rareHistory=state.rareHistory.slice(-120);
    return safeSet(STORAGE_KEY,JSON.stringify(state));
  }
  function pad(n){return String(n).padStart(2,'0');}
  function dateKey(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  function escapeHTML(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function getMonthTheme(date){
    var m=date.getMonth()+1,day=date.getDate();
    if(m===1&&day<=7)return 'newyear';
    if(m===1||m===2)return 'winter';
    if(m===3)return 'early-spring';
    if(m===4)return 'spring';
    if(m===5)return 'fresh-green';
    if(m===6)return 'early-summer';
    if(m===7)return 'summer';
    if(m===8)return 'summer-festival';
    if(m===9)return 'early-autumn';
    if(m===10)return 'autumn';
    if(m===11)return 'late-autumn';
    return 'christmas';
  }
  function getSeasonKey(month){return month===12||month<=2?'winter':month<=5?'spring':month<=8?'summer':'autumn';}
  function getTheme(id){for(var i=0;i<MONTHS.length;i++)if(MONTHS[i].id===id)return MONTHS[i];return MONTHS[0];}
  function getThemeForDate(date){return getTheme(getMonthTheme(date));}
  function getYearRecord(year){
    var key=String(year),y=state.years[key];
    if(!y){y={year:Number(year),months:{},seasons:{},days:[],badges:{},achievements:{},newYearMedal:false,rareEvents:[],firstVisit:null,lastVisit:null};state.years[key]=y;}
    if(!y.months)y.months={};if(!y.seasons)y.seasons={};if(!Array.isArray(y.days))y.days=[];if(!y.badges)y.badges={};if(!y.achievements)y.achievements={};if(!Array.isArray(y.rareEvents))y.rareEvents=[];
    return y;
  }
  function updateYearAchievements(y){
    y.achievements.fourSeasons=SEASONS.every(function(s){return !!y.seasons[s.id];});
    y.achievements.twelveMonths=Array.from({length:12},function(_,i){return !!y.months[i+1];}).every(Boolean);
    y.achievements.sixMonths=Object.keys(y.months).filter(function(k){return !!y.months[k];}).length>=6;
    y.achievements.thirtyVisits=y.days.length>=30;
  }
  function rollRare(date){
    var r=Math.random();
    for(var i=0;i<RARE_EVENTS.length;i++)if(r<RARE_EVENTS[i].threshold)return {id:RARE_EVENTS[i].id,claimed:false,discoveredAt:Date.now()};
    return {id:'',claimed:true,discoveredAt:Date.now()};
  }
  function getRareToday(date){var key=dateKey(date);if(!Object.prototype.hasOwnProperty.call(state.rareDaily,key)){state.rareDaily[key]=rollRare(date);saveState();}return state.rareDaily[key];}
  function findRare(id){for(var i=0;i<RARE_EVENTS.length;i++)if(RARE_EVENTS[i].id===id)return RARE_EVENTS[i];return null;}
  function recordToday(date,announce){
    var d=date||new Date(),year=d.getFullYear(),month=d.getMonth()+1,key=dateKey(d),themeId=getMonthTheme(d),record=getYearRecord(year);
    if(!record.days.some(function(x){return x.date===key;})){
      record.days.push({date:key,month:month,theme:themeId,season:getSeasonKey(month),event:getTheme(themeId).name});
      record.days.sort(function(a,b){return a.date.localeCompare(b.date);});
      record.months[month]=true;record.seasons[getSeasonKey(month)]=true;record.badges[getSeasonKey(month)]=true;record.badges[themeId]=true;
      if(!record.firstVisit)record.firstVisit=key;record.lastVisit=key;
    }
    state.unlockedThemes[themeId]=true;
    if(month===1&&d.getDate()<=7){record.newYearMedal=true;record.badges.newyearMedal=true;state.unlockedThemes.newyear=true;}
    var rare=getRareToday(d);
    if(rare&&rare.id){var rareDef=findRare(rare.id);if(rareDef){record.badges['rare-'+rare.id]=!!rare.claimed;if(!record.rareEvents.some(function(x){return x.date===key&&x.id===rare.id;}))record.rareEvents.push({date:key,id:rare.id,claimed:!!rare.claimed});if(announce&&!rare.claimed&&!rare.toastShown){rare.toastShown=true;saveState();showRareToast(rareDef);}}}
    updateYearAchievements(record);
    if(record.achievements.fourSeasons)record.badges.fourSeasons=true;
    if(record.achievements.twelveMonths)record.badges.twelveMonths=true;
    if(record.achievements.sixMonths)record.badges.sixMonths=true;
    if(record.achievements.thirtyVisits)record.badges.thirtyVisits=true;
    selectedYear=year;saveState();applyScene();
    if(panel&&!panel.hidden)renderPanel();
    return {year:record,theme:getTheme(themeId),rare:rare};
  }
  function getCurrentThemeId(){return state.themeMode==='auto'?getMonthTheme(new Date()):state.themeMode;}
  function colorForTheme(theme){return theme||getTheme(getMonthTheme(new Date()));}
  function applyScene(){
    if(!document.documentElement||!document.body)return;
    var id=getCurrentThemeId(),theme=colorForTheme(getTheme(id)),rgb=theme.rgb||[70,100,130];
    if(!state.unlockedThemes[id]&&id!=='omega') {id=getMonthTheme(new Date());theme=getTheme(id);rgb=theme.rgb;}
    var root=document.documentElement,body=document.body;
    root.dataset.omegaScene=id;root.style.setProperty('--omega-scene-rgb',rgb.join(','));root.style.setProperty('--omega-scene-accent',theme.accent||'#9adcf0');
    body.dataset.omegaScene=id;body.classList.add('omega-scene-enhanced');body.classList.toggle('omega-scene-manual',state.themeMode!=='auto');
    body.style.setProperty('--omega-scene-rgb',rgb.join(','));body.style.setProperty('--omega-scene-accent',theme.accent||'#9adcf0');
  }
  function makeStyles(){
    if(document.getElementById('omega-season-chronicle-style'))return;
    var style=document.createElement('style');style.id='omega-season-chronicle-style';style.textContent=`
      html[data-omega-scene] body.omega-scene-enhanced{isolation:isolate;background-color:#030812!important;background-image:radial-gradient(ellipse at 13% 8%,rgba(var(--omega-scene-rgb),.34),transparent 40%),radial-gradient(ellipse at 86% 68%,rgba(var(--omega-scene-rgb),.2),transparent 38%),radial-gradient(ellipse at 50% 112%,rgba(var(--omega-scene-rgb),.23),transparent 48%),radial-gradient(ellipse at 24% 44%,rgba(72,151,223,.075),transparent 28%),radial-gradient(ellipse at 78% 18%,rgba(163,130,255,.07),transparent 25%),radial-gradient(1.5px 1.5px at 18px 26px,rgba(255,255,255,.82) 50%,transparent 100%),radial-gradient(1px 1px at 72px 84px,rgba(215,238,255,.68) 50%,transparent 100%),radial-gradient(1px 1px at 132px 44px,rgba(255,231,184,.62) 50%,transparent 100%),radial-gradient(1px 1px at 210px 170px,rgba(200,228,255,.48) 50%,transparent 100%),radial-gradient(1px 1px at 46px 198px,rgba(255,255,255,.42) 50%,transparent 100%),linear-gradient(145deg,#040917 0%,#081427 52%,#030711 100%)!important;background-size:auto,auto,auto,auto,auto,150px 150px,190px 190px,230px 230px,317px 317px,431px 431px,auto!important;background-attachment:fixed!important;transition:background-color 2.4s ease,background-image 2.4s ease}
      body.omega-scene-enhanced::before,body.omega-scene-enhanced::after{content:'';position:fixed;inset:-12%;z-index:-1;pointer-events:none;will-change:transform,opacity}
      body.omega-scene-enhanced::before{background:radial-gradient(ellipse at 22% 36%,rgba(var(--omega-scene-rgb),.17),transparent 33%),radial-gradient(ellipse at 76% 24%,rgba(112,120,255,.1),transparent 32%),radial-gradient(ellipse at 55% 82%,rgba(var(--omega-scene-rgb),.13),transparent 39%),radial-gradient(ellipse at 48% 48%,rgba(118,204,255,.055),transparent 58%),conic-gradient(from 210deg at 55% 42%,transparent 0deg,rgba(104,165,255,.035) 72deg,transparent 145deg,rgba(255,211,145,.025) 220deg,transparent 300deg);filter:blur(28px);opacity:.92;animation:omegaNebulaDrift 48s ease-in-out infinite alternate}
      body.omega-scene-enhanced::after{background:radial-gradient(ellipse at 50% 100%,rgba(var(--omega-scene-rgb),.19),transparent 53%),radial-gradient(ellipse at 50% 78%,rgba(128,190,255,.055),transparent 44%),linear-gradient(180deg,transparent 55%,rgba(3,8,18,.3));opacity:.74;animation:omegaHorizonPulse 24s ease-in-out infinite alternate}
      @keyframes omegaNebulaDrift{0%{transform:translate3d(-1.2%,.4%,0) scale(1)}100%{transform:translate3d(1.4%,-.7%,0) scale(1.045)}}
      @keyframes omegaHorizonPulse{0%{opacity:.48}100%{opacity:.82}}
      body.omega-scene-enhanced :is(.column-left,.column-center,.column-right){background-image:linear-gradient(145deg,rgba(var(--omega-scene-rgb),.12),rgba(4,11,22,.74) 56%,rgba(var(--omega-scene-rgb),.055))!important}
      body.omega-scene-enhanced :is(.display-group,.tab-pane,.settings-group,.prestige-wrapper,.upgrade-matrix-grid,.mz-progress-board){box-shadow:0 14px 38px rgba(0,0,0,.2),inset 0 1px rgba(255,255,255,.035)}
      body.omega-scene-enhanced .game-title{text-shadow:0 0 22px rgba(var(--omega-scene-rgb),.24)}
      #omegaSeasonArchiveTrigger{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:29px;padding:5px 9px;margin:4px 2px;border:1px solid rgba(var(--omega-scene-rgb),.85);border-radius:999px;background:linear-gradient(135deg,rgba(var(--omega-scene-rgb),.35),rgba(5,13,25,.92));color:#edf8ff;font:800 10px/1.2 system-ui,sans-serif;letter-spacing:.035em;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.08);transition:transform .2s ease,filter .2s ease}
      #omegaSeasonArchiveTrigger:hover{filter:brightness(1.2);transform:translateY(-1px)}
      #omegaSeasonArchiveTrigger:focus-visible,#omegaSeasonCollectionPanel button:focus-visible,#omegaSeasonCollectionPanel select:focus-visible{outline:2px solid var(--omega-scene-accent,#9adcf0);outline-offset:3px}
      #omegaSeasonCollectionPanel{position:fixed;inset:0;z-index:100060;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(0,4,12,.72);backdrop-filter:blur(10px);font:500 13px/1.5 system-ui,sans-serif;color:#eef7ff}
      #omegaSeasonCollectionPanel[hidden]{display:none!important}
      #omegaSeasonCollectionPanel .osc-shell{display:flex;flex-direction:column;width:min(940px,100%);max-height:min(90vh,900px);overflow:hidden;border:1px solid rgba(var(--omega-scene-rgb),.62);border-radius:20px;background:radial-gradient(ellipse at 100% 0%,rgba(var(--omega-scene-rgb),.24),transparent 42%),linear-gradient(145deg,#101f32f5,#050c18f7 78%);box-shadow:0 26px 90px rgba(0,0,0,.62),0 0 46px rgba(var(--omega-scene-rgb),.13)}
      #omegaSeasonCollectionPanel .osc-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px;border-bottom:1px solid rgba(190,220,255,.13)}
      #omegaSeasonCollectionPanel .osc-kicker{display:block;color:var(--omega-scene-accent,#9adcf0);font-size:9px;font-weight:900;letter-spacing:.18em}
      #omegaSeasonCollectionPanel .osc-heading{display:block;margin-top:2px;font-size:17px;font-weight:950;letter-spacing:.035em}
      #omegaSeasonCollectionPanel .osc-close{width:38px;height:38px;flex:0 0 38px;border:1px solid #536a83;border-radius:11px;background:#13263a;color:#fff;font-size:18px;cursor:pointer}
      #omegaSeasonCollectionPanel .osc-nav{display:flex;gap:6px;overflow-x:auto;padding:9px 14px;border-bottom:1px solid rgba(190,220,255,.1);scrollbar-width:thin}
      #omegaSeasonCollectionPanel .osc-nav button,#omegaSeasonCollectionPanel .osc-btn{min-height:36px;padding:8px 11px;border:1px solid rgba(148,180,210,.27);border-radius:9px;background:rgba(18,39,59,.88);color:#dceeff;font:800 11px/1.2 system-ui,sans-serif;white-space:nowrap;cursor:pointer}
      #omegaSeasonCollectionPanel .osc-nav button[aria-pressed="true"]{border-color:var(--omega-scene-accent,#9adcf0);background:rgba(var(--omega-scene-rgb),.32);color:#fff;box-shadow:inset 0 -2px var(--omega-scene-accent,#9adcf0)}
      #omegaSeasonCollectionPanel .osc-content{padding:15px;overflow:auto;overscroll-behavior:contain}
      #omegaSeasonCollectionPanel .osc-hero{position:relative;overflow:hidden;padding:18px;border:1px solid rgba(var(--omega-scene-rgb),.62);border-radius:16px;background:radial-gradient(ellipse at 95% 0%,rgba(var(--omega-scene-rgb),.37),transparent 55%),linear-gradient(130deg,rgba(22,43,65,.96),rgba(7,17,31,.96));}
      #omegaSeasonCollectionPanel .osc-hero::after{content:'✦';position:absolute;right:22px;top:14px;color:rgba(255,255,255,.13);font-size:82px;line-height:1}
      #omegaSeasonCollectionPanel .osc-hero-icon{font-size:32px;line-height:1.2}
      #omegaSeasonCollectionPanel .osc-hero h3{position:relative;z-index:1;margin:7px 0 4px;font-size:19px;letter-spacing:.045em}
      #omegaSeasonCollectionPanel .osc-hero p{position:relative;z-index:1;max-width:700px;margin:4px 0;color:#b9cadc;font-size:12px;line-height:1.65}
      #omegaSeasonCollectionPanel .osc-meta{position:relative;z-index:1;color:var(--omega-scene-accent,#9adcf0);font-size:10px;font-weight:900;letter-spacing:.08em}
      #omegaSeasonCollectionPanel .osc-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}
      #omegaSeasonCollectionPanel .osc-stat{padding:11px;border:1px solid rgba(155,185,214,.18);border-radius:12px;background:rgba(12,28,45,.78)}
      #omegaSeasonCollectionPanel .osc-stat b{display:block;font-size:19px;font-variant-numeric:tabular-nums;color:#f3f8ff}
      #omegaSeasonCollectionPanel .osc-stat span{display:block;margin-top:2px;color:#9db2c8;font-size:9px;font-weight:800;letter-spacing:.07em}
      #omegaSeasonCollectionPanel .osc-section-title{margin:16px 0 8px;color:var(--omega-scene-accent,#9adcf0);font-size:11px;font-weight:950;letter-spacing:.12em}
      #omegaSeasonCollectionPanel .osc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      #omegaSeasonCollectionPanel .osc-card{min-width:0;padding:11px;border:1px solid rgba(144,177,207,.2);border-radius:12px;background:linear-gradient(145deg,rgba(20,39,59,.84),rgba(7,17,29,.92));}
      #omegaSeasonCollectionPanel .osc-card.is-done{border-color:rgba(124,220,180,.42);background:linear-gradient(145deg,rgba(22,64,58,.45),rgba(8,22,32,.94))}
      #omegaSeasonCollectionPanel .osc-card.is-locked{opacity:.6;filter:saturate(.62)}
      #omegaSeasonCollectionPanel .osc-card-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
      #omegaSeasonCollectionPanel .osc-card-icon{font-size:22px}
      #omegaSeasonCollectionPanel .osc-status{padding:3px 6px;border-radius:999px;background:rgba(255,255,255,.06);color:#9eb4c9;font-size:9px;font-weight:800;white-space:nowrap}
      #omegaSeasonCollectionPanel .osc-card.is-done .osc-status{background:rgba(83,206,154,.14);color:#9ce9c3}
      #omegaSeasonCollectionPanel .osc-card strong{display:block;margin:5px 0 3px;color:#edf6ff;font-size:11px}
      #omegaSeasonCollectionPanel .osc-card small{display:block;color:#94a9bd;font-size:10px;line-height:1.5}
      #omegaSeasonCollectionPanel .osc-card .osc-btn{width:100%;margin-top:9px;min-height:32px;font-size:10px}
      #omegaSeasonCollectionPanel .osc-month-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
      #omegaSeasonCollectionPanel .osc-month{padding:10px;border:1px solid rgba(144,177,207,.19);border-radius:11px;background:rgba(10,24,40,.76)}
      #omegaSeasonCollectionPanel .osc-month.is-done{border-color:rgba(124,220,180,.4)}
      #omegaSeasonCollectionPanel .osc-month b{display:block;color:var(--omega-scene-accent,#9adcf0);font-size:9px;letter-spacing:.12em}
      #omegaSeasonCollectionPanel .osc-month strong{display:block;margin:3px 0;color:#eaf4ff;font-size:11px}
      #omegaSeasonCollectionPanel .osc-month small{display:block;color:#93a9bd;font-size:9px;line-height:1.45}
      #omegaSeasonCollectionPanel .osc-meter{height:8px;overflow:hidden;border-radius:999px;background:#07121f;border:1px solid #284157;margin:8px 0}
      #omegaSeasonCollectionPanel .osc-meter span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--omega-scene-accent,#9adcf0),#b9a5ff,#f5d18b);transition:width .7s cubic-bezier(.2,.8,.2,1)}
      #omegaSeasonCollectionPanel .osc-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:4px 0 10px}
      #omegaSeasonCollectionPanel select{min-height:36px;padding:7px 10px;border:1px solid #45617a;border-radius:9px;background:#0b1b2c;color:#edf6ff;font:700 11px system-ui,sans-serif}
      #omegaSeasonCollectionPanel .osc-log{display:grid;gap:6px}
      #omegaSeasonCollectionPanel .osc-log-item{display:grid;grid-template-columns:110px minmax(0,1fr) auto;align-items:center;gap:9px;padding:10px;border:1px solid rgba(144,177,207,.18);border-radius:10px;background:rgba(10,24,40,.74)}
      #omegaSeasonCollectionPanel .osc-log-date{color:var(--omega-scene-accent,#9adcf0);font:800 10px/1.3 ui-monospace,monospace}
      #omegaSeasonCollectionPanel .osc-log-main{min-width:0;color:#eaf4ff;font-size:11px;font-weight:800}
      #omegaSeasonCollectionPanel .osc-log-main small{display:block;color:#91a7bb;font-size:9px;font-weight:500}
      #omegaSeasonCollectionPanel .osc-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid rgba(190,220,255,.12);background:rgba(3,10,19,.4)}
      #omegaSeasonCollectionPanel .osc-foot small{color:#7f96ad;font-size:9px}
      #omegaSeasonChronicleToast{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));z-index:100070;transform:translateX(-50%);width:min(440px,calc(100vw - 24px));padding:12px 14px;border:1px solid rgba(var(--omega-scene-rgb),.8);border-radius:14px;background:linear-gradient(135deg,rgba(17,37,57,.98),rgba(4,12,23,.98));color:#f4f8ff;box-shadow:0 14px 44px rgba(0,0,0,.45);font:700 12px/1.45 system-ui,sans-serif;animation:oscToastIn .35s cubic-bezier(.2,.8,.2,1)}
      #omegaSeasonChronicleToast[hidden]{display:none!important}
      #omegaSeasonChronicleToast button{display:block;margin-top:7px;padding:6px 9px;border:1px solid rgba(var(--omega-scene-rgb),.7);border-radius:8px;background:rgba(var(--omega-scene-rgb),.25);color:#fff;font:800 10px system-ui,sans-serif;cursor:pointer}
      @keyframes oscToastIn{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}
      @media(max-width:700px){#omegaSeasonCollectionPanel{padding:6px}#omegaSeasonCollectionPanel .osc-shell{max-height:94vh;border-radius:15px}#omegaSeasonCollectionPanel .osc-head{padding:11px 12px}#omegaSeasonCollectionPanel .osc-content{padding:10px}#omegaSeasonCollectionPanel .osc-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#omegaSeasonCollectionPanel .osc-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#omegaSeasonCollectionPanel .osc-month-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}#omegaSeasonCollectionPanel .osc-card{padding:9px}#omegaSeasonCollectionPanel .osc-log-item{grid-template-columns:84px minmax(0,1fr);gap:6px}#omegaSeasonCollectionPanel .osc-log-item .osc-status{grid-column:2;justify-self:start}}
      @media(max-width:390px){#omegaSeasonArchiveTrigger{font-size:9px;padding:4px 7px}#omegaSeasonCollectionPanel .osc-month-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#omegaSeasonCollectionPanel .osc-grid{grid-template-columns:1fr}}
      body.omega-ui-comfort.omega-scene-enhanced::before,body.omega-ui-comfort.omega-scene-enhanced::after{animation-duration:90s;opacity:.42}
      body.omega-ui-focus.omega-scene-enhanced::before,body.omega-ui-focus.omega-scene-enhanced::after{animation:none;opacity:.16;filter:none}
      @media(prefers-reduced-motion:reduce){body.omega-scene-enhanced::before,body.omega-scene-enhanced::after{animation:none!important}#omegaSeasonChronicleToast{animation:none}}
    `;
    document.head.appendChild(style);
  }
  function showRareToast(event){
    var node=document.getElementById('omegaSeasonChronicleToast');if(!node){node=document.createElement('div');node.id='omegaSeasonChronicleToast';node.hidden=true;document.body.appendChild(node);}
    node.innerHTML='<strong>'+escapeHTML(event.icon+' '+event.name+' 発生！')+'</strong><div>'+escapeHTML(event.desc)+'</div><button type="button" id="oscToastOpen">イベントを確認する</button>';
    node.hidden=false;var b=node.querySelector('#oscToastOpen');if(b)b.addEventListener('click',function(){openPanel('today');});
    if(toastTimer)clearTimeout(toastTimer);toastTimer=setTimeout(function(){node.hidden=true;},10000);
  }
  function ensureTrigger(){
    if(!document.body)return;
    if(document.getElementById('omegaSeasonArchiveTrigger'))return;
    trigger=document.createElement('button');trigger.type='button';trigger.id='omegaSeasonArchiveTrigger';trigger.textContent='🏅 SEASON ARCHIVE';trigger.title='季節イベント・記念品・年間記録・背景コレクション';trigger.addEventListener('click',function(){openPanel('today');});
    var widget=document.getElementById('omegaSeasonWidget');
    if(widget)widget.appendChild(trigger);else{trigger.style.position='fixed';trigger.style.top='10px';trigger.style.left='10px';trigger.style.zIndex='100019';document.body.appendChild(trigger);}
  }
  function buildPanel(){
    if(panel||!document.body)return panel;
    panel=document.createElement('div');panel.id='omegaSeasonCollectionPanel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','季節イベント・コレクション');
    panel.innerHTML='<section class="osc-shell"><header class="osc-head"><div><span class="osc-kicker">INFINITY MATRIX · WORLD CHRONICLE</span><strong class="osc-heading">SEASONAL COLLECTION</strong></div><button class="osc-close" type="button" aria-label="閉じる">×</button></header><nav class="osc-nav" aria-label="季節コレクション"><button type="button" data-tab="today">今日のイベント</button><button type="button" data-tab="collection">バッジ・実績</button><button type="button" data-tab="history">年間参加履歴</button><button type="button" data-tab="themes">背景・テーマ</button></nav><main class="osc-content" id="oscContent"></main><footer class="osc-foot"><small>記録はこのブラウザ内の専用データとして保存されます。ゲーム本体のセーブ形式は変更しません。</small><button type="button" class="osc-btn" data-action="export">記録をバックアップ</button></footer></section>';
    document.body.appendChild(panel);content=panel.querySelector('#oscContent');
    panel.querySelector('.osc-close').addEventListener('click',closePanel);
    panel.addEventListener('click',function(e){if(e.target===panel)closePanel();});
    panel.querySelectorAll('[data-tab]').forEach(function(b){b.addEventListener('click',function(){activeTab=b.dataset.tab;renderPanel();});});
    panel.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var action=b.dataset.action;
      if(action==='export')exportRecords();
      if(action==='claim-rare')claimRareToday();
      if(action==='apply-theme')setTheme(b.dataset.theme);
      if(action==='favorite-theme')setFavorite(b.dataset.theme);
      if(action==='auto-theme')setTheme('auto');
      if(action==='favorite-now')reapplyFavorite();
      if(action==='year-prev'){selectedYear--;renderPanel();}
      if(action==='year-next'){selectedYear++;renderPanel();}
    });
    panel.addEventListener('change',function(e){if(e.target&&e.target.id==='oscYearSelect'){selectedYear=Number(e.target.value)||new Date().getFullYear();renderPanel();}});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&panel&&!panel.hidden)closePanel();});
    return panel;
  }
  function openPanel(tab){
    buildPanel();if(!panel)return;activeTab=tab||activeTab;recordToday(new Date(),false);panel.hidden=false;renderPanel();
    var close=panel.querySelector('.osc-close');if(close)close.focus();
  }
  function closePanel(){if(panel)panel.hidden=true;if(trigger)trigger.focus();}
  function renderPanel(){
    if(!panel||panel.hidden||!content)return;
    panel.querySelectorAll('[data-tab]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.tab===activeTab));});
    if(activeTab==='collection')renderCollection();else if(activeTab==='history')renderHistory();else if(activeTab==='themes')renderThemes();else renderToday();
  }
  function stat(value,label){return '<div class="osc-stat"><b>'+escapeHTML(value)+'</b><span>'+escapeHTML(label)+'</span></div>';}
  function renderToday(){
    var now=new Date(),theme=getThemeForDate(now),yr=getYearRecord(now.getFullYear()),months=Object.keys(yr.months).filter(function(k){return !!yr.months[k];}).length,seasons=Object.keys(yr.seasons).filter(function(k){return !!yr.seasons[k];}).length,rare=getRareToday(now),rareDef=rare&&rare.id?findRare(rare.id):null;
    var status=rareDef?(rare.claimed?'受取済み':'発生中'):'本日のレア出現なし';
    var html='<section class="osc-hero"><div class="osc-hero-icon">'+theme.icon+'</div><div class="osc-meta">'+escapeHTML(theme.range)+' · '+now.getFullYear()+'</div><h3>'+escapeHTML(theme.name+' / '+theme.ja)+'</h3><p>'+escapeHTML(theme.desc)+'</p><div class="osc-meter"><span style="width:'+(months/12*100)+'%"></span></div><div class="osc-meta">年間参加 '+months+'/12か月 · '+seasons+'/4季節</div></section>';
    html+='<div class="osc-stats">'+stat(months+'/12','MONTH EVENTS')+stat(seasons+'/4','SEASONS')+stat(yr.days.length,'VISIT DAYS')+stat(yr.newYearMedal?'獲得':'未獲得','NEW YEAR MEDAL')+'</div>';
    html+='<div class="osc-section-title">TODAY&#39;S SPECIAL EVENT</div>';
    if(rareDef){html+='<div class="osc-card is-done"><div class="osc-card-top"><span class="osc-card-icon">'+rareDef.icon+'</span><span class="osc-status">'+status+'</span></div><strong>'+escapeHTML(rareDef.name)+' · '+escapeHTML(rareDef.probability)+'</strong><small>'+escapeHTML(rareDef.desc)+'</small>'+(rare.claimed?'<small>このイベントの報酬は受け取り済みです。</small>':'<button type="button" class="osc-btn" data-action="claim-rare">限定ボーナスを受け取る</button>')+'</div>';}else{html+='<div class="osc-card"><div class="osc-card-top"><span class="osc-card-icon">🔭</span><span class="osc-status">低確率イベント抽選済み</span></div><strong>静かな宇宙の一日</strong><small>レア現象は日付ごとに一度だけ抽選されます。明日のログインで再びチャンスがあります。</small></div>';}
    html+='<div class="osc-section-title">12-MONTH EVENT CALENDAR</div><div class="osc-month-grid">';
    MONTHS.filter(function(x){return x.month>0;}).forEach(function(m){var done=!!yr.months[m.month],isCurrent=now.getMonth()+1===m.month;html+='<div class="osc-month '+(done?'is-done':'')+'"><b>'+m.short+' · '+pad(m.month)+'</b><strong>'+m.icon+' '+escapeHTML(m.ja)+'</strong><small>'+escapeHTML(m.range)+'<br>'+(done?'✓ 参加記録あり':isCurrent?'開催中':'未参加')+'</small></div>';});
    html+='</div><div class="osc-section-title">SEASON MILESTONES</div><div class="osc-grid">';
    SEASONS.forEach(function(s){var done=!!yr.seasons[s.id];html+='<div class="osc-card '+(done?'is-done':'')+'"><div class="osc-card-top"><span class="osc-card-icon">'+s.icon+'</span><span class="osc-status">'+(done?'参加済み':'未参加')+'</span></div><strong>'+s.name+' シーズンバッジ</strong><small>この年の'+s.name+'イベントに参加すると記録されます。</small></div>';});
    html+='</div>';
    content.innerHTML=html;
  }
  function yearOptions(){var years=Object.keys(state.years).map(Number).filter(Number.isFinite);if(years.indexOf(new Date().getFullYear())===-1)years.push(new Date().getFullYear());years.sort(function(a,b){return b-a;});return years;}
  function renderCollection(){
    var y=getYearRecord(selectedYear),monthCount=Object.keys(y.months).filter(function(k){return !!y.months[k];}).length,seasonCount=Object.keys(y.seasons).filter(function(k){return !!y.seasons[k];}).length;
    var html='<div class="osc-toolbar"><div><strong>'+selectedYear+' COLLECTION</strong><div class="osc-meta">年間コレクション進行</div></div><select id="oscYearSelect" aria-label="記録する年">'+yearOptions().map(function(v){return '<option value="'+v+'" '+(v===selectedYear?'selected':'')+'>'+v+'年</option>';}).join('')+'</select></div>';
    html+='<div class="osc-stats">'+stat(monthCount+'/12','MONTH BADGES')+stat(seasonCount+'/4','SEASON BADGES')+stat(y.newYearMedal?'1':'0','YEAR MEDALS')+stat(y.rareEvents.length,'RARE EVENTS')+'</div>';
    html+='<div class="osc-section-title">SEASON LIMITED BADGES</div><div class="osc-grid">';
    SEASONS.forEach(function(s){var done=!!y.seasons[s.id];html+='<div class="osc-card '+(done?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">'+s.icon+'</span><span class="osc-status">'+(done?'UNLOCKED':'LOCKED')+'</span></div><strong>'+s.name+' LIMITED BADGE</strong><small>'+(done?'この年の'+s.name+'イベント参加を記録しました。':s.name+'イベント期間中に訪問すると獲得。')+'</small></div>';});
    var ny=!!y.newYearMedal;html+='<div class="osc-card '+(ny?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">🏅</span><span class="osc-status">'+(ny?'UNLOCKED':'LOCKED')+'</span></div><strong>'+selectedYear+' NEW YEAR MEDAL</strong><small>'+(ny?'この年の新年記念メダルを獲得済み。':'1月1日〜7日に訪問すると年号入りメダルを獲得。')+'</small></div>';
    html+='<div class="osc-card '+(y.achievements.fourSeasons?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">🏆</span><span class="osc-status">'+(y.achievements.fourSeasons?'UNLOCKED':'LOCKED')+'</span></div><strong>FOUR SEASONS COMPLETE</strong><small>同じ年に春・夏・秋・冬の4つの季節イベントすべてに参加。</small></div>';
    html+='<div class="osc-card '+(y.achievements.twelveMonths?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">📅</span><span class="osc-status">'+(y.achievements.twelveMonths?'UNLOCKED':'LOCKED')+'</span></div><strong>12 MONTHS COMPLETE</strong><small>1月から12月まで、すべての月のイベント参加を記録。</small></div>';
    html+='<div class="osc-card '+(y.achievements.sixMonths?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">🌟</span><span class="osc-status">'+(y.achievements.sixMonths?'UNLOCKED':'LOCKED')+'</span></div><strong>HALF YEAR EXPLORER</strong><small>1年間で6か月以上のイベントに参加。</small></div>';
    html+='<div class="osc-card '+(y.achievements.thirtyVisits?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">🧭</span><span class="osc-status">'+(y.achievements.thirtyVisits?'UNLOCKED':'LOCKED')+'</span></div><strong>CHRONICLE KEEPER</strong><small>30日以上の参加記録を残す。</small></div>';
    html+='</div><div class="osc-section-title">12 MONTH STAMPS</div><div class="osc-grid">';
    MONTHS.filter(function(x){return x.month>0;}).forEach(function(m){var done=!!y.months[m.month];html+='<div class="osc-card '+(done?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">'+m.icon+'</span><span class="osc-status">'+(done?'参加済み':'未参加')+'</span></div><strong>'+pad(m.month)+' · '+escapeHTML(m.name)+'</strong><small>'+escapeHTML(m.range)+'</small></div>';});
    html+='</div><div class="osc-section-title">RARE DISCOVERIES</div><div class="osc-grid">';
    RARE_EVENTS.forEach(function(r){var done=y.rareEvents.some(function(x){return x.id===r.id;});html+='<div class="osc-card '+(done?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">'+r.icon+'</span><span class="osc-status">'+(done?'発見済み':'未発見')+'</span></div><strong>'+escapeHTML(r.name)+' · '+r.probability+'</strong><small>'+escapeHTML(r.desc)+'</small></div>';});
    html+='</div>';
    content.innerHTML=html;
  }
  function renderHistory(){
    var years=yearOptions(),y=getYearRecord(selectedYear),sorted=y.days.slice().sort(function(a,b){return b.date.localeCompare(a.date);});
    var html='<div class="osc-toolbar"><div><strong>'+selectedYear+' EVENT HISTORY</strong><div class="osc-meta">参加・訪問した日の記録</div></div><select id="oscYearSelect" aria-label="履歴の年">'+years.map(function(v){return '<option value="'+v+'" '+(v===selectedYear?'selected':'')+'>'+v+'年</option>';}).join('')+'</select></div>';
    html+='<div class="osc-stats">'+stat(sorted.length,'VISIT DAYS')+stat(Object.keys(y.months).filter(function(k){return !!y.months[k];}).length,'MONTHS')+stat(Object.keys(y.seasons).filter(function(k){return !!y.seasons[k];}).length,'SEASONS')+stat(y.rareEvents.length,'RARE EVENTS')+'</div>';
    html+='<div class="osc-log">';
    if(!sorted.length)html+='<div class="osc-card"><strong>まだ参加履歴がありません</strong><small>季節イベント期間中にこのソフトを開くと、自動的に記録されます。</small></div>';
    sorted.forEach(function(x){var rare=y.rareEvents.find(function(r){return r.date===x.date;});html+='<div class="osc-log-item"><span class="osc-log-date">'+escapeHTML(x.date)+'</span><span class="osc-log-main">'+escapeHTML(x.event||x.theme)+'<small>'+escapeHTML(x.season||'')+' · '+escapeHTML(getTheme(x.theme).range||'')+'</small></span><span class="osc-status">'+(rare?'✨ RARE':'✓ VISITED')+'</span></div>';});
    html+='</div>';
    content.innerHTML=html;
  }
  function renderThemes(){
    var current=getCurrentThemeId(),fav=state.favoriteTheme;
    var html='<div class="osc-hero"><div class="osc-hero-icon">🎨</div><div class="osc-meta">PERSONAL SEASON DISPLAY</div><h3>好きな季節のテーマを再表示</h3><p>一度アンロックした季節背景は、イベント期間外でもいつでも再表示できます。「カレンダーに戻す」で現在の日付のテーマに戻ります。</p><div class="osc-toolbar"><button type="button" class="osc-btn" data-action="auto-theme">カレンダーに追従</button><button type="button" class="osc-btn" data-action="favorite-now">♥ お気に入りを再表示</button></div></div>';
    html+='<div class="osc-section-title">UNLOCKED BACKGROUNDS</div><div class="osc-grid">';
    MONTHS.forEach(function(t){var unlocked=!!state.unlockedThemes[t.id],selected=current===t.id,liked=fav===t.id,canUse=unlocked||t.id==='omega'&&unlocked;
      html+='<div class="osc-card '+(unlocked?'is-done':'is-locked')+'"><div class="osc-card-top"><span class="osc-card-icon">'+t.icon+'</span><span class="osc-status">'+(unlocked?(selected?'表示中':'UNLOCKED'):'LOCKED')+'</span></div><strong>'+escapeHTML(t.name)+' · '+escapeHTML(t.ja)+'</strong><small>'+escapeHTML(t.desc)+'</small>';
      if(unlocked){html+='<button type="button" class="osc-btn" data-action="apply-theme" data-theme="'+t.id+'">'+(selected?'表示中':'この背景を表示')+'</button><button type="button" class="osc-btn" data-action="favorite-theme" data-theme="'+t.id+'">'+(liked?'♥ お気に入り解除':'☆ お気に入りに設定')+'</button>';}
      else html+='<small>解放条件：'+escapeHTML(t.unlock)+'</small>';
      html+='</div>';
    });
    html+='</div><div class="osc-section-title">CURRENT DISPLAY</div><div class="osc-card"><strong>'+(state.themeMode==='auto'?'📆 カレンダー連動':escapeHTML(getTheme(state.themeMode).name+' / '+getTheme(state.themeMode).ja))+'</strong><small>'+(state.themeMode==='auto'?'日付に合わせて毎月のテーマへ自動で切り替わります。':'手動テーマを表示中です。カレンダーに追従を押すと自動表示へ戻ります。')+'</small><small>お気に入り：'+(fav?escapeHTML(getTheme(fav).name):'未設定')+'</small></div>';
    content.innerHTML=html;
  }
  function setTheme(id){
    if(id==='auto'){state.themeMode='auto';saveState();applyScene();renderPanel();return true;}
    if(!state.unlockedThemes[id])return false;
    state.themeMode=id;saveState();applyScene();renderPanel();return true;
  }
  function setFavorite(id){
    if(!state.unlockedThemes[id])return false;
    state.favoriteTheme=state.favoriteTheme===id?'':id;saveState();renderPanel();return true;
  }
  function reapplyFavorite(){if(state.favoriteTheme&&state.unlockedThemes[state.favoriteTheme])setTheme(state.favoriteTheme);else if(trigger)showToast('お気に入りテーマがまだありません。先に背景をアンロックしてください。');}
  function showToast(message){var node=document.getElementById('omegaSeasonChronicleToast');if(!node){node=document.createElement('div');node.id='omegaSeasonChronicleToast';document.body.appendChild(node);}node.textContent=message;node.hidden=false;if(toastTimer)clearTimeout(toastTimer);toastTimer=setTimeout(function(){node.hidden=true;},5000);}
  function claimRareToday(){
    var now=new Date(),rare=getRareToday(now),def=rare&&rare.id?findRare(rare.id):null;if(!def||rare.claimed)return false;
    var game=window.game,credited=false,rewardLabel='';
    if(game&&typeof window.D==='function'&&typeof window.getTotalCps==='function'){
      try{
        var cps=window.D(window.getTotalCps());if(cps.lt(0))cps=window.D(0);
        var reward=cps.mul(def.rewardSeconds);if(reward.lt(1))reward=window.D(1);
        game.energy=window.D(game.energy||0).add(reward);credited=true;rewardLabel=String(reward);
        if(typeof window.saveGameManual==='function')window.saveGameManual();
        if(typeof window.refreshUI==='function')window.refreshUI();
        else if(typeof window.updateUI==='function')window.updateUI();
      }catch(e){console.warn('[OMEGA Seasonal Chronicle] energy reward skipped',e);}
    }
    rare.claimed=true;var year=getYearRecord(now.getFullYear());year.badges['rare-'+def.id]=true;
    var rareRecord=year.rareEvents.find(function(x){return x.date===dateKey(now)&&x.id===def.id;});if(rareRecord)rareRecord.claimed=true;else year.rareEvents.push({date:dateKey(now),id:def.id,claimed:true});
    if(def.theme)state.unlockedThemes[def.theme]=true;
    if(def.id==='omega-rift'){state.unlockedThemes.omega=true;year.badges.omega=true;}
    saveState();showToast(def.icon+' '+def.name+' を受け取りました。'+(credited?' エネルギー +'+rewardLabel:' 限定コレクションを解放しました。'));
    applyScene();renderPanel();return true;
  }
  function exportRecords(){
    try{var blob=new Blob([JSON.stringify({format:'OMEGA-SEASONAL-CHRONICLE',version:1,exportedAt:new Date().toISOString(),data:state},null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download='omega-seasonal-chronicle-backup.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToast('季節イベント記録をバックアップしました。');}catch(e){showToast('バックアップの作成に失敗しました。');}
  }
  function checkCalendar(){var before=state.themeMode;recordToday(new Date(),true);if(before==='auto')applyScene();}
  function init(){
    if(!document.body||!document.head)return;
    makeStyles();ensureTrigger();buildPanel();recordToday(new Date(),true);
    window.addEventListener('omega:seasonchange',function(){checkCalendar();});
    window.addEventListener('omega:newyear',function(){checkCalendar();openPanel('today');});
    document.addEventListener('visibilitychange',function(){if(!document.hidden)checkCalendar();});
    window.addEventListener('pageshow',checkCalendar);
    setInterval(checkCalendar,60000);
  }
  window.OMEGASeasonalChronicle={
    getState:function(){return JSON.parse(JSON.stringify(state));},
    getThemeForDate:function(date){return getThemeForDate(date instanceof Date?date:new Date(date));},
    getEventForDate:function(date){var d=date instanceof Date?date:new Date(date);return {theme:getThemeForDate(d),season:getSeasonKey(d.getMonth()+1),year:d.getFullYear(),month:d.getMonth()+1};},
    open:openPanel,recordToday:recordToday,setTheme:setTheme,setFavorite:setFavorite,reapplyFavorite:reapplyFavorite,claimRare:claimRareToday,refresh:checkCalendar
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
