/* MZ Progression Archive — 500 additional, persistent milestones + seasonal event missions.
   Uses the existing achievement database and save arrays; no existing resource rules are changed. */
(function MZProgressionArchive(){
  'use strict';
  if(window.__MZ_PROGRESS_ARCHIVE__) return;
  window.__MZ_PROGRESS_ARCHIVE__=true;

  function safeNumber(v){var n=Number(v);return Number.isFinite(n)?n:0;}
  function getGame(){return window.game||(typeof game!=='undefined'?game:null);}
  function totalOf(arr){return Array.isArray(arr)?arr.reduce(function(s,v){return s+Math.max(0,safeNumber(v));},0):0;}
  function sumFacilities(g){return totalOf(g&&g.facCounts);}
  function sumLevels(g,field){return totalOf(g&&g[field]);}
  function uniqueLevels(g){var arrays=['upgLevels','amUpgLevels','tlUpgLevels'];return arrays.reduce(function(sum,k){var a=g&&g[k];return sum+(Array.isArray(a)?a.reduce(function(n,v){return n+(safeNumber(v)>0?1:0);},0):0);},0);}
  function uniqueFacilities(g){var a=g&&g.facCounts;return Array.isArray(a)?a.reduce(function(n,v){return n+(safeNumber(v)>0?1:0);},0):0;}
  function numberLabel(n){
    if(n>=1e12)return n.toExponential(1).replace('+','');
    return Math.round(n).toLocaleString('ja-JP');
  }
  function add(list,id,text,desc,category,req){
    list.push({id:id,text:text,desc:desc,category:category,req:req});
  }
  function buildMilestones(){
    var out=[],g;
    // 100 energy exponent checkpoints: e+10 through e+1000.
    for(var i=1;i<=100;i++){
      (function(exp){add(out,'x500_energy_'+exp,'宇宙出力 E+'+exp,'エネルギーが 1e'+exp+' に到達する。エネルギー階梯 '+i+'/100。','エネルギー進化',function(){g=getGame();return !!(g&&typeof D==='function'&&D(g.energy).gte('1e'+exp));});})(i*10);
    }
    // 60 lifetime click checkpoints, distributed logarithmically.
    for(var c=1;c<=60;c++){
      (function(target,rank){add(out,'x500_click_'+rank,'コア共鳴 '+numberLabel(target)+' 回','累計コアクリックが '+numberLabel(target)+' 回に到達する。','コア操作',function(){g=getGame();return !!(g&&safeNumber(g.totalClicks)>=target);});})(Math.ceil(Math.pow(10,c/4)),c);
    }
    // 50 production-rate checkpoints.
    for(var p=1;p<=50;p++){
      (function(exp,rank){add(out,'x500_cps_'+rank,'生産特異点 E+'+exp+'/秒', '秒間生成量が 1e'+exp+' に到達する。','生産・自動化',function(){try{return typeof getTotalCps==='function'&&typeof D==='function'&&D(getTotalCps()).gte('1e'+exp);}catch(e){return false;}});})(p*3,p);
    }
    // 40 total-factory checkpoints.
    for(var f=1;f<=40;f++){
      (function(target,rank){add(out,'x500_fac_total_'+rank,'巨大設備群 '+numberLabel(target)+' 基','全施設の保有合計が '+numberLabel(target)+' 基に到達する。','施設コレクション',function(){g=getGame();return !!(g&&sumFacilities(g)>=target);});})(Math.ceil(Math.pow(2,f/2)),f);
    }
    // 60 dedicated ownership milestones: first 12 facilities × 5 tiers.
    var tiers=[1,10,25,50,100];
    for(var fi=0;fi<12;fi++){
      for(var ti=0;ti<tiers.length;ti++){
        (function(idx,target){var factoryName=(typeof DB_FACTORIES!=='undefined'&&DB_FACTORIES[idx]&&DB_FACTORIES[idx].name)?DB_FACTORIES[idx].name:'施設 '+(idx+1);add(out,'x500_fac_'+idx+'_'+target,factoryName+' × '+target,factoryName+' の保有数が '+target+' 基に到達する。','施設コレクション',function(){g=getGame();return !!(g&&safeNumber(g.facCounts&&g.facCounts[idx])>=target);});})(fi,tiers[ti]);
      }
    }
    // 75 upgrade investment milestones across three upgrade layers.
    var upgradeSets=[['upgLevels','概念改良'],['amUpgLevels','反物質改良'],['tlUpgLevels','時間律改良']];
    for(var us=0;us<upgradeSets.length;us++){
      for(var ui=1;ui<=25;ui++){
        (function(field,label,target,rank){add(out,'x500_upgrade_'+field+'_'+rank,label+' 総レベル '+numberLabel(target),label+' 全体の合計レベルが '+numberLabel(target)+' に到達する。','研究・アップグレード',function(){g=getGame();return !!(g&&sumLevels(g,field)>=target);});})(upgradeSets[us][0],upgradeSets[us][1],Math.ceil(Math.pow(2,ui/2)),ui);
      }
    }
    // 45 prestige checkpoints across all three prestige layers.
    var prestigeTiers=[1,2,3,5,10,15,20,30,50,75,100,150,200,300,500];
    var prestigeSets=[['prestigeAmCount','反物質転生'],['prestigeTlCount','時間軸切断'],['prestigeGxCount','銀河統合']];
    for(var ps=0;ps<prestigeSets.length;ps++){
      for(var pt=0;pt<prestigeTiers.length;pt++){
        (function(field,label,target,rank){add(out,'x500_prestige_'+field+'_'+rank,label+' '+target+' 回',label+' の累計実行回数が '+target+' 回に到達する。','転生・長期戦略',function(){g=getGame();return !!(g&&safeNumber(g[field])>=target);});})(prestigeSets[ps][0],prestigeSets[ps][1],prestigeTiers[pt],pt+1);
      }
    }
    // 30 total play-time milestones.
    var playMinutes=[5,10,15,20,30,45,60,90,120,180,240,300,360,480,600,720,900,1200,1500,1800,2100,2400,2700,3000,3600,4200,4800,5400,6000,7200];
    for(var tm=0;tm<playMinutes.length;tm++){
      (function(minutes,rank){add(out,'x500_time_'+rank,'宇宙観測 '+(minutes<60?minutes+' 分':(minutes/60)+' 時間'),'累積プレイ時間が '+(minutes<60?minutes+' 分':(minutes/60)+' 時間')+' に到達する。','継続プレイ',function(){g=getGame();return !!(g&&safeNumber(g.totalTime)>=minutes*60);});})(playMinutes[tm],tm+1);
    }
    // 40 system-mastery checkpoints, covering achievement breadth, facility diversity and automation.
    for(var ac=1;ac<=20;ac++){
      (function(target,rank){add(out,'x500_master_ach_'+rank,'称号コレクター '+target,'解除済み実績が '+target+' 個に到達する。','システムマスター',function(){g=getGame();return !!(g&&((Array.isArray(g.achievements)?g.achievements.length:0)>=target));});})(ac*5,ac);
    }
    [1,2,3,5,8,10,15,20,25,30].forEach(function(target,idx){
      add(out,'x500_master_fac_types_'+(idx+1),'多様な設備 '+target+' 種','異なる施設を '+target+' 種類以上保有する。','システムマスター',function(){g=getGame();return !!(g&&uniqueFacilities(g)>=target);});
    });
    for(var au=1;au<=4;au++){
      (function(target,rank){add(out,'x500_master_auto_'+rank,'自動化マスター '+target+'/4','自動化スイッチを '+target+' 系統以上有効にする。','システムマスター',function(){g=getGame();if(!g)return false;var n=['autoFacEnabled','autoUpgEnabled','autoAmEnabled','autoPrestigeAmEnabled'].reduce(function(s,k){return s+(g[k]?1:0);},0);return n>=target;});})(au,au);
    }
    [5,10,20,30,50,75].forEach(function(target,idx){
      add(out,'x500_master_upgrade_types_'+(idx+1),'研究網の広がり '+target,'異なるアップグレードを '+target+' 種類以上取得する。','システムマスター',function(){g=getGame();return !!(g&&uniqueLevels(g)>=target);});
    });
    return out;
  }

  var extras=buildMilestones();
  if(extras.length!==500) console.warn('[MZ Progress Archive] expected 500 milestones; got',extras.length);
  function attachDatabase(){
    if(typeof DB_ACHIEVEMENTS==='undefined'||!Array.isArray(DB_ACHIEVEMENTS)) return false;
    var known=new Set(DB_ACHIEVEMENTS.map(function(a){return a.id;}));
    extras.forEach(function(a){if(!known.has(a.id))DB_ACHIEVEMENTS.push(a);});
    return true;
  }

  function isUnlocked(ach,g){
    return !!(g&&((g.unlockedAchievements&&g.unlockedAchievements[ach.id])||(Array.isArray(g.achievements)&&g.achievements.indexOf(ach.id)!==-1)));
  }
  function checkAndSync(){
    var g=getGame(); if(!g||typeof DB_ACHIEVEMENTS==='undefined')return 0;
    if(!Array.isArray(g.achievements))g.achievements=[];
    if(!g.unlockedAchievements||typeof g.unlockedAchievements!=='object')g.unlockedAchievements={};
    var newly=[];
    for(var i=0;i<DB_ACHIEVEMENTS.length;i++){
      var a=DB_ACHIEVEMENTS[i];
      if(isUnlocked(a,g)){g.unlockedAchievements[a.id]=true;if(g.achievements.indexOf(a.id)===-1)g.achievements.push(a.id);continue;}
      try{
        if(a.req&&a.req()){
          g.unlockedAchievements[a.id]=true;g.achievements.push(a.id);newly.push(a);
          try{var hooks=window.ModAPI&&window.ModAPI.hooks&&window.ModAPI.hooks.onAchievement;if(Array.isArray(hooks))hooks.forEach(function(cb){try{cb({id:a.id,text:a.text});}catch(e){}});}catch(e){}
        }
      }catch(e){}
    }
    if(newly.length){
      try{if(window.SoundManager&&typeof SoundManager.playAchievement==='function')SoundManager.playAchievement();}catch(e){}
      var shown=newly.slice(0,3).map(function(a){return a.text;}).join(' / ');
      var extra=newly.length>3?' ほか '+(newly.length-3)+' 個':'';
      try{if(typeof createToast==='function')createToast('🏆 実績解除 ×'+newly.length,shown+extra);}catch(e){}
      try{if(typeof pushLog==='function')pushLog('🏆 新しい実績を '+newly.length+' 個解除しました。','var(--color-upgrade)');}catch(e){}
    }
    return newly.length;
  }

  var filters={query:'',category:'すべて',unlockedOnly:false,visible:72};
  var board=null, listEl=null, summaryEl=null, moreBtn=null;
  function make(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
  function installBoard(){
    var pane=document.getElementById('tab-ach'),container=document.getElementById('containerAchievements');
    if(!pane||!container||document.getElementById('mzProgressArchiveTools'))return;
    board=make('section','mz-progress-board');board.id='mzProgressArchiveTools';
    var top=make('div','mz-pa-top');
    var left=make('div','');left.appendChild(make('strong','mz-pa-title','🏆 PROGRESSION ARCHIVE'));
    left.appendChild(make('span','mz-pa-sub','通常実績 + 追加マイルストーン500個'));
    summaryEl=make('div','mz-pa-summary','0 / 0');
    top.appendChild(left);top.appendChild(summaryEl);board.appendChild(top);
    var bar=make('div','mz-pa-bar');var fill=make('span','');fill.id='mzPaFill';bar.appendChild(fill);board.appendChild(bar);
    var tools=make('div','mz-pa-tools');
    var search=make('input','mz-pa-search');search.type='search';search.placeholder='実績を検索（名前・説明）';search.setAttribute('aria-label','実績を検索');search.addEventListener('input',function(){filters.query=search.value.trim().toLowerCase();filters.visible=72;renderAchievements();});
    var select=make('select','mz-pa-select');select.setAttribute('aria-label','実績カテゴリ');
    [['すべて','すべて'],['エネルギー進化','エネルギー進化'],['コア操作','コア操作'],['生産・自動化','生産・自動化'],['施設コレクション','施設コレクション'],['研究・アップグレード','研究・アップグレード'],['転生・長期戦略','転生・長期戦略'],['継続プレイ','継続プレイ'],['システムマスター','システムマスター'],['既存実績','既存実績']].forEach(function(o){var op=make('option','',o[0]);op.value=o[1];select.appendChild(op);});
    select.addEventListener('change',function(){filters.category=select.value;filters.visible=72;renderAchievements();});
    var unlockedLabel=make('label','mz-pa-check');var unlocked=make('input','');unlocked.type='checkbox';unlocked.addEventListener('change',function(){filters.unlockedOnly=unlocked.checked;filters.visible=72;renderAchievements();});unlockedLabel.appendChild(unlocked);unlockedLabel.appendChild(document.createTextNode('解除済みのみ'));
    tools.appendChild(search);tools.appendChild(select);tools.appendChild(unlockedLabel);board.appendChild(tools);
    var pass=make('section','mz-season-pass');pass.id='mzSeasonPass';board.appendChild(pass);
    pane.insertBefore(board,container);
    listEl=container;
    moreBtn=make('button','mz-pa-more','さらに72件表示');moreBtn.type='button';moreBtn.addEventListener('click',function(){filters.visible+=72;renderAchievements();});
    container.insertAdjacentElement('afterend',moreBtn);
  }
  function allAchievements(){return (typeof DB_ACHIEVEMENTS!=='undefined'&&Array.isArray(DB_ACHIEVEMENTS))?DB_ACHIEVEMENTS:[];}
  function renderAchievements(){
    if(!listEl)return;
    var g=getGame(),all=allAchievements(),unlocked=all.filter(function(a){return isUnlocked(a,g);}).length;
    if(summaryEl)summaryEl.textContent=unlocked.toLocaleString('ja-JP')+' / '+all.length.toLocaleString('ja-JP')+' 達成';
    var pct=all.length?unlocked/all.length*100:0;var fill=document.getElementById('mzPaFill');if(fill)fill.style.width=pct.toFixed(2)+'%';
    var filtered=all.filter(function(a){
      var cat=a.category||'既存実績';
      if(filters.category!=='すべて'&&cat!==filters.category)return false;
      if(filters.unlockedOnly&&!isUnlocked(a,g))return false;
      if(filters.query){var hay=(String(a.text||'')+' '+String(a.desc||'')+' '+cat).toLowerCase();if(hay.indexOf(filters.query)===-1)return false;}
      return true;
    });
    var view=filtered.slice(0,filters.visible);listEl.textContent='';
    view.forEach(function(a){
      var got=isUnlocked(a,g),card=make('article','mz-ach-card'+(got?' is-unlocked':''));
      var head=make('div','mz-ach-head');var title=make('strong','mz-ach-name',(got?'🏆 ':'🔒 ')+String(a.text||'無題'));var state=make('span','mz-ach-state',got?'達成済み':'未達成');head.appendChild(title);head.appendChild(state);
      var desc=make('p','mz-ach-desc',String(a.desc||''));var foot=make('div','mz-ach-foot');foot.appendChild(make('span','mz-ach-category',a.category||'既存実績'));foot.appendChild(make('span','mz-ach-id',String(a.id||'')));
      card.appendChild(head);card.appendChild(desc);card.appendChild(foot);listEl.appendChild(card);
    });
    if(moreBtn){moreBtn.hidden=filtered.length<=filters.visible;moreBtn.textContent='さらに表示（残り '+Math.max(0,filtered.length-filters.visible)+' 件）';}
    if(!view.length)listEl.appendChild(make('div','mz-ach-empty','該当する実績がありません。検索語やカテゴリを変えてみてください。'));
  }

  var PASS_KEY='omega_season_progress_v1';
  var passState=null, passRoot=null;
  function parseDecimal(v){try{return typeof D==='function'?D(v||0):Number(v||0);}catch(e){return typeof D==='function'?D(0):0;}}
  function decimalMul(v,n){try{return typeof v.mul==='function'?v.mul(n):v*n;}catch(e){return typeof D==='function'?D(0):0;}}
  function decimalGte(a,b){try{return typeof a.gte==='function'?a.gte(b):Number(a)>=Number(b);}catch(e){return false;}}
  function createPassState(eventKey,g){
    var energy=parseDecimal(g&&g.energy||0);var goal=decimalMul(energy,10);
    if(decimalGte(parseDecimal(1000),goal))goal=parseDecimal(1000);
    return {eventKey:eventKey,baseClicks:safeNumber(g&&g.totalClicks),baseTime:safeNumber(g&&g.totalTime),baseAchievements:Array.isArray(g&&g.achievements)?g.achievements.length:0,energyGoal:typeof goal.toString==='function'?goal.toString():String(goal),medals:passState?safeNumber(passState.medals):0,claimed:[],history:passState&&Array.isArray(passState.history)?passState.history.slice(-11):[]};
  }
  function loadPassState(g){
    var season=window.OMEGASeasonal&&window.OMEGASeasonal.getInfo?window.OMEGASeasonal.getInfo():null;
    var key=season?season.eventKey:(new Date().getFullYear()+'-winter');
    try{passState=JSON.parse(localStorage.getItem(PASS_KEY)||'null');}catch(e){passState=null;}
    if(!passState||passState.eventKey!==key){
      if(passState&&passState.eventKey){passState.history=Array.isArray(passState.history)?passState.history:[];passState.history.push({eventKey:passState.eventKey,medals:safeNumber(passState.medals),claimed:Array.isArray(passState.claimed)?passState.claimed.length:0});}
      passState=createPassState(key,g);passState.history=(passState.history||[]).slice(-12);savePassState();
    } else {
      if(!Array.isArray(passState.claimed))passState.claimed=[];
      if(!Array.isArray(passState.history))passState.history=[];
      passState.medals=safeNumber(passState.medals);
      if(!passState.energyGoal)passState.energyGoal='1000';
    }
  }
  function savePassState(){try{localStorage.setItem(PASS_KEY,JSON.stringify(passState));}catch(e){}}
  function passMissions(g){
    g=g||getGame();if(!g||!passState)return [];
    var clicks=Math.max(0,safeNumber(g.totalClicks)-passState.baseClicks);
    var played=Math.max(0,safeNumber(g.totalTime)-passState.baseTime);
    var achievements=Math.max(0,(Array.isArray(g.achievements)?g.achievements.length:0)-passState.baseAchievements);
    var facilities=sumFacilities(g);
    var energyNow=parseDecimal(g.energy||0),energyGoal=parseDecimal(passState.energyGoal);
    return [
      {id:'tap500',title:'季節の鼓動',desc:'このイベント中にコアを500回タップ',value:clicks,target:500,reward:1,format:function(v){return Math.floor(v).toLocaleString('ja-JP');}},
      {id:'tap5000',title:'連なる星の鼓動',desc:'このイベント中にコアを5,000回タップ',value:clicks,target:5000,reward:3,format:function(v){return Math.floor(v).toLocaleString('ja-JP');}},
      {id:'play15',title:'季節の観測者',desc:'このイベント中に15分プレイ',value:played,target:900,reward:2,format:function(v){return Math.floor(v/60)+' 分';}},
      {id:'play60',title:'星空の守り手',desc:'このイベント中に合計1時間プレイ',value:played,target:3600,reward:4,format:function(v){return Math.floor(v/60)+' 分';}},
      {id:'fac25',title:'宇宙建設計画',desc:'施設を合計25基以上保有',value:facilities,target:25,reward:2,format:function(v){return Math.floor(v).toLocaleString('ja-JP');}},
      {id:'energy',title:'季節のエネルギー',desc:'イベント開始時より10倍以上のエネルギーに到達（最低1,000）',value:decimalGte(energyNow,energyGoal)?1:0,target:1,reward:3,format:function(v){return v?'達成':'未達成';}},
      {id:'ach10',title:'称号ハンター',desc:'このイベント中に新しい実績を10個解除',value:achievements,target:10,reward:2,format:function(v){return Math.floor(v).toLocaleString('ja-JP');}}
    ];
  }
  function claimPassMission(id){
    var g=getGame();if(!g||!passState)return;
    var m=passMissions(g).find(function(x){return x.id===id;});if(!m||passState.claimed.indexOf(id)!==-1)return;
    var done=typeof m.value==='number'?m.value>=m.target:m.value>=m.target;if(!done)return;
    passState.claimed.push(id);passState.medals=safeNumber(passState.medals)+m.reward;savePassState();renderPass();
    try{if(typeof createToast==='function')createToast('🎖️ 季節ミッション達成',m.title+' · 季節メダル +'+m.reward);}catch(e){}
  }
  function renderPass(){
    if(!passRoot)return;var g=getGame();if(!g)return;
    var info=window.OMEGASeasonal&&window.OMEGASeasonal.getInfo?window.OMEGASeasonal.getInfo():null;
    var missions=passMissions(g);passRoot.textContent='';
    var head=make('div','mz-sp-head');var h=make('div','');h.appendChild(make('strong','mz-sp-title',(info?info.emoji+' '+info.label:'✦ SEASON EVENT')+' · SEASON PASS'));
    h.appendChild(make('span','mz-sp-note','イベントごとに更新される期間限定目標'));head.appendChild(h);
    var medal=safeNumber(passState.medals),rank=1+Math.floor(medal/5),bar=make('div','mz-sp-rank');bar.appendChild(make('b','', '季節メダル '+medal));bar.appendChild(make('span','','ランク '+rank+' · 次のランクまで '+(5-medal%5)+' 枚'));passRoot.appendChild(head);passRoot.appendChild(bar);
    var grid=make('div','mz-sp-grid');
    missions.forEach(function(m){
      var claimed=passState.claimed.indexOf(m.id)!==-1;
      var current=typeof m.value==='number'?m.value:0;var ratio=m.target?Math.max(0,Math.min(1,current/m.target)):0;
      var card=make('div','mz-sp-mission'+(claimed?' claimed':''));
      card.appendChild(make('strong','mz-sp-mission-title',(claimed?'✓ ':'')+m.title));card.appendChild(make('span','mz-sp-mission-desc',m.desc));
      var line=make('div','mz-sp-meter');var fill=make('span','');fill.style.width=(ratio*100)+'%';line.appendChild(fill);card.appendChild(line);
      var stat=make('div','mz-sp-stat');stat.appendChild(make('span','',m.format?m.format(current)+' / '+m.format(m.target):current+' / '+m.target));
      var btn=make('button','mz-sp-claim',claimed?'受取済み':(ratio>=1?'メダルを受け取る':'メダル '+m.reward+' 枚'));btn.type='button';btn.disabled=claimed||ratio<1;btn.addEventListener('click',function(){claimPassMission(m.id);});stat.appendChild(btn);card.appendChild(stat);grid.appendChild(card);
    });
    passRoot.appendChild(grid);
  }

  function addStyles(){
    if(document.getElementById('mz-progress-archive-style'))return;
    var s=document.createElement('style');s.id='mz-progress-archive-style';s.textContent=`
      .mz-progress-board{margin:12px 0 14px;padding:12px;border:1px solid color-mix(in srgb,var(--season-accent,#67e8f9) 34%,#294965);border-radius:12px;background:linear-gradient(145deg,rgba(14,31,49,.98),rgba(8,18,32,.98));box-shadow:0 8px 24px rgba(0,0,0,.18);}
      .mz-pa-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.mz-pa-title{display:block;color:#eafaff;font-size:13px;letter-spacing:.04em}.mz-pa-sub{display:block;color:#8fa9bd;font-size:10px;margin-top:3px}.mz-pa-summary{font-size:12px;font-weight:900;color:var(--season-accent,#67e8f9);font-variant-numeric:tabular-nums;}
      .mz-pa-bar,.mz-sp-meter{height:7px;overflow:hidden;background:#07111e;border:1px solid #29435a;border-radius:999px;margin:9px 0}.mz-pa-bar span,.mz-sp-meter span{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--season-accent,#67e8f9),#a78bfa,#facc15);border-radius:inherit;transition:width .25s ease}
      .mz-pa-tools{display:grid;grid-template-columns:minmax(130px,1.3fr) minmax(130px,1fr) auto;gap:7px;margin:10px 0}.mz-pa-tools input,.mz-pa-tools select{min-width:0;width:100%;padding:8px 9px;border-radius:8px;border:1px solid #34516b;background:#081827;color:#e8f5ff;font-size:12px}.mz-pa-check{display:flex;align-items:center;gap:6px;color:#b8c9d8;font-size:11px;white-space:nowrap}
      .mz-season-pass{margin:10px 0 12px;padding:10px;border:1px solid rgba(255,210,120,.22);border-radius:10px;background:linear-gradient(135deg,rgba(95,68,22,.18),rgba(12,26,42,.7))}.mz-sp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.mz-sp-title{font-size:12px;color:#ffe1a1}.mz-sp-note{display:block;font-size:10px;color:#91a7bc;margin-top:3px}.mz-sp-rank{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:8px 0;color:#f8d78c;font-size:11px}.mz-sp-rank span{color:#9fb0c0}.mz-sp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:7px}.mz-sp-mission{min-width:0;padding:9px;border:1px solid #33475a;border-radius:8px;background:rgba(5,14,26,.68)}.mz-sp-mission.claimed{border-color:#548c73;background:rgba(30,88,58,.13)}.mz-sp-mission-title{display:block;color:#e9f3ff;font-size:11px}.mz-sp-mission-desc{display:block;color:#95a8ba;font-size:10px;line-height:1.4;margin-top:4px;min-height:28px}.mz-sp-meter{margin:7px 0 5px;height:5px}.mz-sp-stat{display:flex;align-items:center;justify-content:space-between;gap:5px;color:#9db4c7;font-size:10px}.mz-sp-claim{padding:5px 8px;border-radius:6px;border:1px solid #52758c;background:#18364b;color:#e6fbff;font-size:10px;font-weight:800;white-space:nowrap}.mz-sp-claim:disabled{opacity:.45;cursor:not-allowed}.mz-pa-more{display:block;width:min(100%,360px);margin:10px auto;padding:10px;border-radius:8px;border:1px solid #41647f;background:#132c41;color:#dff6ff;font-weight:800;cursor:pointer}.mz-ach-card{min-width:0;padding:10px;border:1px solid #2b4056;border-radius:9px;background:linear-gradient(145deg,rgba(16,32,49,.96),rgba(8,19,34,.96));}.mz-ach-card.is-unlocked{border-color:color-mix(in srgb,var(--season-accent,#67e8f9) 50%,#31536a);background:linear-gradient(145deg,rgba(20,55,59,.86),rgba(9,24,37,.98));}.mz-ach-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.mz-ach-name{font-size:11px;line-height:1.45;color:#eaf5ff;overflow-wrap:anywhere}.mz-ach-state{flex:0 0 auto;font-size:9px;border-radius:999px;padding:3px 6px;background:rgba(255,255,255,.06);color:#9eb2c2}.is-unlocked .mz-ach-state{background:rgba(70,190,145,.12);color:#8de5c2}.mz-ach-desc{margin:7px 0;color:#9baec0;font-size:10px;line-height:1.5;overflow-wrap:anywhere}.mz-ach-foot{display:flex;justify-content:space-between;align-items:center;gap:6px}.mz-ach-category{font-size:9px;color:var(--season-accent,#78dff1)}.mz-ach-id{font-size:8px;color:#5e7184}.mz-ach-empty{text-align:center;padding:20px;color:#9fb2c4;font-size:12px}#containerAchievements{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:8px!important;align-items:stretch}
      @media(max-width:700px){.mz-pa-tools{grid-template-columns:1fr 1fr}.mz-pa-search{grid-column:1/-1}.mz-pa-check{grid-column:1/-1}.mz-pa-top{align-items:flex-start}.mz-season-pass{padding:8px}.mz-sp-grid{grid-template-columns:1fr}}
      /* Three-column desktop grid: keep the center playable area flexible instead of allowing column collisions. */
      @media(min-width:1025px){body{display:grid!important;grid-template-columns:minmax(250px,.86fr) minmax(340px,1.7fr) minmax(265px,.92fr)!important;width:100vw!important;min-width:0!important;height:100vh!important;overflow:hidden!important;gap:0!important}.column-left,.column-center,.column-right{width:auto!important;min-width:0!important;max-width:none!important;flex:none!important;min-height:0!important}.column-left{overflow-y:auto!important;padding:clamp(8px,1vw,16px)!important}.column-center{overflow:hidden!important}.column-right{overflow-y:auto!important;overflow-x:hidden!important}.center-content-viewport{min-height:0!important;min-width:0!important;overscroll-behavior:contain}.tab-navigation-bar{flex:0 0 auto;max-width:100%;overscroll-behavior-x:contain}}
      @media(max-width:1024px){body{padding-bottom:76px!important}.column-left,.column-center,.column-right{min-width:0!important;max-width:100%!important;width:100%!important}.column-center{overflow:visible!important}.center-content-viewport{overflow:visible!important}.column-right{overflow:visible!important}}
      /* One compact OMEGA CONTROL dock replaces the scattered floating launchers. */
      #omegaControlDock{right:max(10px,env(safe-area-inset-right))!important;bottom:max(10px,env(safe-area-inset-bottom))!important;width:min(250px,calc(100vw - 20px))!important;max-width:calc(100vw - 20px)!important;z-index:99992!important}
      #omegaControlDock .ocd-body{max-height:min(66vh,560px)!important;overflow:auto!important;gap:7px!important;padding:10px!important}
      #omegaControlDock .ocd-chevron{display:none!important}
      #omegaControlDock .ocd-toggle{min-height:46px!important;justify-content:flex-start!important}
      #omegaControlDock .ocd-label small{letter-spacing:.04em!important}
      #omegaControlDock .ocd-body>#mqsLauncher,#omegaControlDock .ocd-body>#mz500Launcher,#omegaControlDock .ocd-body>#dopaArcadeBtn{position:static!important;inset:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;transform:none!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;max-width:none!important;min-width:0!important;min-height:38px!important;height:auto!important;margin:0!important;padding:9px 11px!important;border:1px solid rgba(var(--season-accent-rgb,103,232,249),.48)!important;border-radius:10px!important;background:linear-gradient(115deg,rgba(var(--season-rgb,28,119,170),.28),rgba(13,31,49,.96))!important;color:#eafaff!important;box-shadow:inset 0 1px rgba(255,255,255,.08),0 3px 12px rgba(0,0,0,.22)!important;text-align:left!important;font:800 11px/1.35 system-ui,sans-serif!important;white-space:normal!important;cursor:pointer!important}
      #omegaControlDock .ocd-body>#mqsLauncher:hover,#omegaControlDock .ocd-body>#mz500Launcher:hover,#omegaControlDock .ocd-body>#dopaArcadeBtn:hover{filter:brightness(1.16)!important;border-color:var(--season-accent,#67e8f9)!important}
      #omegaControlDock .ocd-body>#megaHUD{position:static!important;inset:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;transform:none!important;width:100%!important;max-width:none!important;display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:5px!important;margin:0!important;padding:0!important;background:transparent!important;box-shadow:none!important}
      #omegaControlDock .ocd-body>#omegaWorldToolsButton{display:flex!important;align-items:center!important;justify-content:center!important;width:100%!important;min-width:0!important;min-height:36px!important;margin:0!important;border-radius:9px!important;background:linear-gradient(115deg,rgba(var(--season-rgb,28,119,170),.32),rgba(13,31,49,.96))!important;color:#eafaff!important;font:800 11px/1.2 system-ui,sans-serif!important;}
      #omegaControlDock .ocd-body>#neonDock{position:static!important;inset:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;transform:none!important;width:100%!important;max-width:none!important;max-height:min(42vh,330px)!important;margin:0!important;overflow:hidden!important;border-radius:10px!important;box-shadow:inset 0 0 0 1px rgba(var(--season-accent-rgb,103,232,249),.2)!important;}
      #omegaControlDock .ocd-body>#neonDock .nd-body{max-height:min(34vh,260px)!important;}
      #omegaControlDock .ocd-body>#megaHUD .mh-chip{flex:1 1 70px!important;padding:5px 7px!important;text-align:center!important;font-size:9px!important;border-radius:8px!important;white-space:nowrap!important}
      #omegaControlDock .ocd-body>#megaHUD #megaOpen{flex:1 1 100%!important;min-height:38px!important;padding:8px 10px!important;text-align:left!important;font-size:11px!important}
      #neonDock{bottom:max(10px,env(safe-area-inset-bottom))!important;left:max(10px,env(safe-area-inset-left))!important;max-width:min(205px,36vw)!important}
      .copyright{bottom:10px!important}
      @media(max-width:520px){#omegaControlDock{width:min(220px,calc(100vw - 20px))!important;right:8px!important;bottom:max(8px,env(safe-area-inset-bottom))!important}#omegaControlDock .ocd-body{max-height:58vh!important}#neonDock{bottom:auto!important;top:max(8px,env(safe-area-inset-top))!important;left:8px!important;max-width:min(140px,36vw)!important}.copyright{bottom:8px!important}}
    `;document.head.appendChild(s);
  }

  function installQuickRail(){
    if(!document.body)return;
    var dock=document.getElementById('omegaControlDock');
    if(!dock){
      dock=document.createElement('aside');dock.id='omegaControlDock';dock.className='omega-control-dock';dock.setAttribute('aria-label','OMEGAコントロール');
      dock.innerHTML='<div class="ocd-body" id="ocdBody" hidden></div><button type="button" class="ocd-toggle" id="ocdToggle" aria-expanded="false" aria-controls="ocdBody"><span class="ocd-glyph">Ω</span><span class="ocd-label"><strong>OMEGA CONTROL</strong><small>GAME · SYSTEMS · PROGRESS</small></span></button>';
      document.body.appendChild(dock);
      var toggle=dock.querySelector('#ocdToggle'),panel=dock.querySelector('#ocdBody');
      toggle.addEventListener('click',function(){var open=!dock.classList.contains('open');dock.classList.toggle('open',open);panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));});
      panel.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;setTimeout(function(){dock.classList.remove('open');panel.hidden=true;toggle.setAttribute('aria-expanded','false');},0);});
      document.addEventListener('pointerdown',function(e){if(!dock.contains(e.target)&&dock.classList.contains('open')){dock.classList.remove('open');panel.hidden=true;toggle.setAttribute('aria-expanded','false');}},true);
    }
    var body=dock.querySelector('#ocdBody');if(!body)return;
    var ids=['omegaWorldToolsButton','omega1000Launcher','oxLauncher','megaHUD','mqsLauncher','mz500Launcher','dopaArcadeBtn','neonDock'];
    function move(){
      ids.forEach(function(id){var el=document.getElementById(id);if(el&&el.parentNode!==body){body.appendChild(el);el.setAttribute('data-omega-hub-item','true');}});
      var oldRail=document.getElementById('omegaFeatureRail');
      if(oldRail){while(oldRail.firstChild)body.appendChild(oldRail.firstChild);oldRail.remove();}
    }
    move();
    if(window.MutationObserver&&!window.__MZ_OMEGA_DOCK_OBSERVER){
      window.__MZ_OMEGA_DOCK_OBSERVER=new MutationObserver(function(){move();});
      window.__MZ_OMEGA_DOCK_OBSERVER.observe(document.body,{childList:true,subtree:true});
      // All launchers are known after initial mount. Disconnect after a short late-mount safety window.
      setTimeout(function(){if(window.__MZ_OMEGA_DOCK_OBSERVER){window.__MZ_OMEGA_DOCK_OBSERVER.disconnect();window.__MZ_OMEGA_DOCK_OBSERVER=null;}},15000);
    }
    var subtitle=dock.querySelector('.ocd-label small');if(subtitle)subtitle.textContent='GAME · SYSTEMS · PROGRESS';
  }

  function init(){
    addStyles();
    installQuickRail();
    if(!attachDatabase())return;
    var g=getGame();if(!g)return;
    if(!Array.isArray(g.achievements))g.achievements=[];
    if(!g.unlockedAchievements||typeof g.unlockedAchievements!=='object')g.unlockedAchievements={};
    // Reconcile legacy save formats once, without touching the original save key or its schema.
    (Array.isArray(g.achievements)?g.achievements:[]).forEach(function(id){g.unlockedAchievements[id]=true;});
    Object.keys(g.unlockedAchievements).forEach(function(id){if(g.unlockedAchievements[id]&&g.achievements.indexOf(id)===-1)g.achievements.push(id);});
    installBoard();passRoot=document.getElementById('mzSeasonPass');loadPassState(g);
    window.checkAchievements=checkAndSync;
    window.renderAchievementsList=renderAchievements;
    checkAndSync();renderAchievements();renderPass();
    if(!window.__MZ_PROGRESS_SYNC_TIMER){window.__MZ_PROGRESS_SYNC_TIMER=setInterval(function(){try{renderPass();var tab=document.getElementById('tab-ach');if(tab&&tab.classList.contains('active'))renderAchievements();}catch(e){}},7000);}
    window.addEventListener('omega:seasonchange',function(){try{loadPassState(getGame());renderPass();}catch(e){}});
    // Keep the progress sidecar fresh without rewriting the user's main game save.
    setInterval(function(){try{if(passState)savePassState();}catch(e){}},30000);
    window.OMEGASeasonPass={getState:function(){return passState;},refresh:renderPass,claim:claimPassMission};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
