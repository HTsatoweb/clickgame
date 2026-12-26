/* MZ Reliability & Feature Suite
 * Additive layer: preserves the original game systems and storage keys.
 * KNclickgame.html does not load this file and is intentionally untouched.
 */
(function MZQualityFeatureSuite(){
  "use strict";
  if (window.__MZ_QFS__) return;
  window.__MZ_QFS__ = true;

  var KEY = "mz_feature_suite_v1";
  var BACKUP_KEY = "mz_feature_suite_backup_v1";
  var SAVE_KEYS = [
    "your_game_save_MZ_key","omega_record_v1","omega_record_cfg_v1","omega_record_view_v1",
    "dopa_kids_pack_v2","omega_core_sys_v1","infinity_omega_expansion_v1","neon_relic_v1",
    "mz_elements_v1","mz_playloop_v1","omega_expansion_v1","infinity_omega_expansion_v1_backup",
    "omega_grind_v1","omega_longplay_v1","mz_login_day","mz_login_n","mz_moments_seen",
    "INFINITY_MATRIX_ENDING_REACHED","mz_controls_v1","game_lang","mz_feature_suite_v1"
  ];
  var today = function(){ var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
  function fresh(){
    return {
      v:1, day:today(), taps:0, events:[], collection:[], boss:{hp:500,max:500,wins:0},
      pet:{name:"コメット",xp:0,level:1,mood:"happy"},
      daily:{tap:0,mini:0,upgrade:0,claimed:[]},
      records:{bestCps:"0",sessionTaps:0,totalTaps:0,miniWins:0,duelWins:0,bestDuel:{p1:0,p2:0}},
      challenge:{active:false,goal:100,seconds:60,startedAt:0,taps:0,best:0,seed:0},
      duel:{active:false,player:1,score1:0,score2:0,startedAt:0,seconds:15},
      settings:{font:100,contrast:false,reducedMotion:false,largeTargets:false,compact:false,theme:"default",volume:50,persona:"friendly"},
      constellation:0, hiddenAsteroids:0, tabSequence:[], lastCoreTapAt:0, titles:[],
      lastEventAt:0, lastBackupAt:0, themePresets:[]
    };
  }
  function read(){
    try { var raw=localStorage.getItem(KEY); if(!raw) return fresh(); var parsed=JSON.parse(raw); var base=fresh();
      Object.keys(base).forEach(function(k){ if(parsed[k]!==undefined) base[k]=parsed[k]; });
      base.settings=Object.assign(fresh().settings,parsed.settings||{});
      base.pet=Object.assign(fresh().pet,parsed.pet||{});
      base.boss=Object.assign(fresh().boss,parsed.boss||{});
      base.daily=Object.assign(fresh().daily,parsed.daily||{});
      base.records=Object.assign(fresh().records,parsed.records||{});
      base.records.bestDuel=Object.assign({p1:0,p2:0},(parsed.records||{}).bestDuel||{});
      base.challenge=Object.assign(fresh().challenge,parsed.challenge||{});
      base.duel=Object.assign(fresh().duel,parsed.duel||{});
      base.events=Array.isArray(base.events)?base.events.slice(0,80):[];
      base.collection=Array.isArray(base.collection)?base.collection:[];
      base.themePresets=Array.isArray(base.themePresets)?base.themePresets.slice(-10):[];
      base.titles=Array.isArray(base.titles)?base.titles:[];
      base.daily.claimed=Array.isArray(base.daily.claimed)?base.daily.claimed:[];
      base.boss.max=Math.max(1,Number(base.boss.max)||500);
      base.boss.hp=Math.max(0,Math.min(base.boss.max,Number(base.boss.hp)||base.boss.max));
      if(base.day!==today()){base.day=today();base.daily={tap:0,mini:0,upgrade:0,claimed:[]};}
      return base;
    } catch(e){ console.warn("Feature suite save read failed",e); return fresh(); }
  }
  var S=read();
  var recentTaps=[];
  var asteroidTimer=0;
  function save(){
    try {
      var old=localStorage.getItem(KEY);
      if(old && Date.now()-(S.lastBackupAt||0)>60000){localStorage.setItem(BACKUP_KEY,old);S.lastBackupAt=Date.now();}
      localStorage.setItem(KEY,JSON.stringify(S));
      return localStorage.getItem(KEY)!=null;
    } catch(e){ console.warn("Feature suite save failed",e); toast("保存エラー","ブラウザの保存領域を確認してください"); return false; }
  }
  function toast(title,msg){ try{ if(typeof createToast==="function") createToast(title,msg); else if(window.NeonEngine&&NeonEngine.toast) NeonEngine.toast(title+"："+msg); }catch(e){} }
  function awardEnergy(mult){
    try{
      if(!window.game||typeof window.D!=="function") return;
      var cps=typeof getTotalCps==="function"?window.D(getTotalCps()):window.D(1);
      var amount=cps.mul(mult||5).max(1);
      window.game.energy=window.D(window.game.energy).add(amount);
      if(typeof refreshUI==="function") refreshUI();
    }catch(e){console.warn("Feature reward skipped",e);}
  }
  function recordEvent(type,label){
    S.events.unshift({at:Date.now(),type:type,label:label});
    S.events=S.events.slice(0,80);
    save();
    try{ if(window.OmegaSyncRecord&&typeof OmegaSyncRecord.addEvent==="function") OmegaSyncRecord.addEvent(label); }catch(e){}
  }
  function collect(id,label){
    if(S.collection.indexOf(id)>=0) return false;
    S.collection.push(id); save(); toast("コレクション獲得",label); return true;
  }
  function damageBoss(){
    if(S.boss.hp<=0) return;
    var damage=1;
    try{ if(window.game&&window.D) damage=Math.max(1,Math.min(50,Math.floor(window.D(window.game.energy).log(10).toNumber()/10)+1)); }catch(e){}
    S.boss.hp=Math.max(0,S.boss.hp-damage);
    if(S.boss.hp===0){S.boss.wins++; awardEnergy(20); collect("boss-"+S.boss.wins,"星喰いの勲章 #"+S.boss.wins); S.boss.hp=S.boss.max; recordEvent("boss","ボス撃破 #"+S.boss.wins); toast("BOSS CLEAR","報酬を獲得しました");}
  }
  function spawnCoreParticle(ev){
    if(S.settings.reducedMotion || (window.__perfFlags&&window.__perfFlags.low)) return;
    var core=document.getElementById("coreTrigger"); if(!core) return;
    var layer=document.getElementById("mqsParticleLayer");
    if(!layer){layer=document.createElement("div");layer.id="mqsParticleLayer";document.body.appendChild(layer);}
    while(layer.childElementCount>22) layer.firstElementChild.remove();
    var r=core.getBoundingClientRect(), x=ev&&Number.isFinite(ev.clientX)?ev.clientX:r.left+r.width/2, y=ev&&Number.isFinite(ev.clientY)?ev.clientY:r.top+r.height/2;
    var p=document.createElement("i");p.className="mqs-particle";p.textContent=["✦","✧","·","⋆"][Math.floor(Math.random()*4)];
    p.style.left=x+"px";p.style.top=y+"px";p.style.setProperty("--mqs-dx",(Math.random()*90-45)+"px");p.style.setProperty("--mqs-dy",(-20-Math.random()*65)+"px");
    layer.appendChild(p);setTimeout(function(){p.remove();},720);
  }
  function updateCpsRing(){
    var core=document.getElementById("coreTrigger");if(!core)return;
    var ring=document.getElementById("mqsCpsRing");
    if(!ring){ring=document.createElement("div");ring.id="mqsCpsRing";ring.className="mqs-cps-ring";document.body.appendChild(ring);}
    var r=core.getBoundingClientRect();ring.style.left=(r.left-8)+"px";ring.style.top=(r.top-8)+"px";ring.style.width=(r.width+16)+"px";ring.style.height=(r.height+16)+"px";
    var now=Date.now();recentTaps=recentTaps.filter(function(t){return now-t<1000;});
    ring.style.setProperty("--mqs-ring-pct",Math.min(100,recentTaps.length*10)+"%");
    ring.style.opacity=recentTaps.length?"0.95":"0.16";
  }
  function coreTap(ev){
    S.taps++; S.records.sessionTaps++; S.records.totalTaps++;
    S.daily.tap++; S.pet.xp++;
    if(S.pet.xp>=20+S.pet.level*10){S.pet.xp=0;S.pet.level++;toast("ペット成長",S.pet.name+" が Lv."+S.pet.level+" になりました");}
    var now=Date.now();recentTaps.push(now);if(recentTaps.length>30)recentTaps.shift();
    S.lastCoreTapAt=now;spawnCoreParticle(ev);updateCpsRing();
    if(S.records.totalTaps%100===0){S.constellation=Math.min(12,S.constellation+1);collect("constellation-"+S.constellation,"星座の星 "+S.constellation+"/12");if(S.constellation===12)toast("星座完成","新しい星座を発見しました！");}
    if(S.challenge.active){S.challenge.taps++; if(S.challenge.taps>=S.challenge.goal){S.challenge.active=false;S.challenge.best=Math.max(S.challenge.best,S.challenge.taps);collect("challenge-"+S.challenge.goal,"カスタムチャレンジ達成");toast("チャレンジ達成",S.challenge.taps+" タップ");}}
    if(S.duel.active){if(S.duel.player===1)S.duel.score1++;else S.duel.score2++;}
    damageBoss();
    if(S.daily.tap>=100 && !S.daily.claimed.includes("tap")){toast("デイリー達成","100タップ達成！報酬はクエスト欄から受け取れます");}
    if(S.records.totalTaps>=10000 && !S.titles.includes("銀河の開拓者")){S.titles.push("銀河の開拓者");toast("称号獲得","銀河の開拓者");}
    save();
  }
  function showSecretAsteroid(){
    if(document.hidden||document.getElementById("mqsSecretAsteroid")||Math.random()>.42)return;
    var a=document.createElement("button");a.id="mqsSecretAsteroid";a.type="button";a.textContent="☄";a.title="隠し小惑星を観測";
    a.style.cssText="position:fixed;z-index:109;left:"+Math.max(8,Math.random()*(innerWidth-58))+"px;top:"+Math.max(60,Math.random()*(innerHeight-100))+"px;border:0;background:transparent;color:#fbbf24;font-size:30px;cursor:pointer;filter:drop-shadow(0 0 8px #f59e0b)";
    a.addEventListener("click",function(){S.hiddenAsteroids++;collect("asteroid-"+S.hiddenAsteroids,"隠し小惑星 #"+S.hiddenAsteroids);awardEnergy(6);recordEvent("secret","隠し小惑星を発見");a.remove();});
    document.body.appendChild(a);setTimeout(function(){a.remove();},18000);
  }
  function exportDuelCard(){
    var c=document.createElement("canvas");c.width=900;c.height=500;var x=c.getContext("2d");
    var g=x.createLinearGradient(0,0,900,500);g.addColorStop(0,"#081528");g.addColorStop(1,"#153d58");x.fillStyle=g;x.fillRect(0,0,900,500);
    x.fillStyle="#67e8f9";x.font="bold 36px system-ui";x.fillText("CLICKGAME · LOCAL DUEL",55,82);
    x.fillStyle="#fff";x.font="bold 64px system-ui";x.fillText("P1  "+S.duel.score1,80,230);x.fillText("P2  "+S.duel.score2,500,230);
    x.fillStyle="#fbbf24";x.font="26px system-ui";x.fillText(S.duel.score1===S.duel.score2?"DRAW":(S.duel.score1>S.duel.score2?"PLAYER 1 WINS":"PLAYER 2 WINS"),80,330);
    x.fillStyle="#a5b4fc";x.font="18px system-ui";x.fillText(new Date().toLocaleString(),80,420);
    c.toBlob(function(blob){if(!blob){toast("画像保存失敗","PNGを生成できませんでした");return;}var u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download="clickgame-duel-result.png";a.click();setTimeout(function(){URL.revokeObjectURL(u);},1500);},"image/png");
  }
  function shareChallenge(){
    var pack={g:S.challenge.goal,t:S.challenge.seconds,s:S.challenge.seed||0};
    var code=btoa(unescape(encodeURIComponent(JSON.stringify(pack))));
    var el=document.getElementById("mqsChallengeCode");if(el)el.value=code;
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(code).then(function(){toast("共有コード","コピーしました");}).catch(function(){toast("共有コード","欄のコードをコピーしてください");});
    else toast("共有コード","欄のコードをコピーしてください");
  }
  function importChallenge(){
    try{var code=document.getElementById("mqsChallengeCode").value.trim();var o=JSON.parse(decodeURIComponent(escape(atob(code))));if(!o||!Number.isFinite(Number(o.g))||!Number.isFinite(Number(o.t)))throw new Error("コード形式が違います");
      S.challenge.goal=Math.max(10,Math.min(100000,Math.floor(o.g)));S.challenge.seconds=Math.max(10,Math.min(3600,Math.floor(o.t)));S.challenge.seed=Number(o.s)||0;save();render();toast("チャレンジ設定","読み込みました");
    }catch(e){toast("コード読込失敗",String(e.message||e));}
  }
  function startEvent(){
    if(S.lastEventAt && Date.now()-S.lastEventAt<120000) return;
    S.lastEventAt=Date.now();
    var pool=["流星群","彗星接近","ブラックホール観測","星雲のきらめき","未知の惑星"]; 
    var name=pool[Math.floor(Math.random()*pool.length)];
    var id="event-"+today()+"-"+Math.floor(Date.now()/120000);
    S.pendingEvent={id:id,name:name,expires:Date.now()+45000};
    recordEvent("event",name+" が出現"); toast("宇宙イベント",name+" が現れました！ラボから確認できます"); render();
  }
  function claimEvent(){
    var e=S.pendingEvent; if(!e||e.expires<Date.now()){S.pendingEvent=null;render();return;}
    awardEnergy(8); collect(e.id,e.name+" の観測記録"); S.pendingEvent=null; recordEvent("event","イベント報酬受取: "+e.name); render();
  }
  function claimDaily(kind){
    if(S.daily.claimed.indexOf(kind)>=0) return;
    var ready=(kind==="tap"&&S.daily.tap>=100)||(kind==="mini"&&S.daily.mini>=1)||(kind==="upgrade"&&S.daily.upgrade>=1);
    if(!ready){toast("まだ未達成","条件を達成すると受け取れます");return;}
    S.daily.claimed.push(kind); awardEnergy(kind==="tap"?10:15); collect("daily-"+today()+"-"+kind,"デイリー記念品"); save(); render();
  }
  function startChallenge(){
    var goal=Number(document.getElementById("mqsGoal")?.value)||100;
    var seconds=Number(document.getElementById("mqsTime")?.value)||60;
    S.challenge={active:true,goal:Math.max(10,Math.min(100000,Math.floor(goal))),seconds:Math.max(10,Math.min(3600,Math.floor(seconds))),startedAt:Date.now(),taps:0,best:S.challenge.best||0};
    toast("チャレンジ開始",S.challenge.goal+"タップに挑戦！");save();render();
  }
  function startDuel(){S.duel={active:true,player:1,score1:0,score2:0,startedAt:Date.now(),seconds:15};toast("ローカル対戦","プレイヤー1の番です。15秒後に交代します");save();render();}
  function endDuel(){
    if(!S.duel.active)return;
    S.duel.active=false;
    if(S.duel.score1>S.duel.score2)S.records.duelWins++;
    S.records.bestDuel.p1=Math.max(S.records.bestDuel.p1||0,S.duel.score1);
    S.records.bestDuel.p2=Math.max(S.records.bestDuel.p2||0,S.duel.score2);
    var result=S.duel.score1===S.duel.score2?"引き分け":(S.duel.score1>S.duel.score2?"プレイヤー1の勝ち":"プレイヤー2の勝ち");
    recordEvent("duel",result+"（"+S.duel.score1+" - "+S.duel.score2+"）");toast("対戦結果",result+" / "+S.duel.score1+" - "+S.duel.score2);save();render();
  }
  function applySettings(){
    var html=document.documentElement;
    html.classList.toggle("mqs-contrast",!!S.settings.contrast);
    html.classList.toggle("mqs-reduced-motion",!!S.settings.reducedMotion);
    html.classList.toggle("mqs-large-targets",!!S.settings.largeTargets);
    html.classList.toggle("mqs-compact",!!S.settings.compact);
    html.style.setProperty("--mqs-font-scale",(Number(S.settings.font)||100)+"%");
    html.classList.remove("mqs-theme-nebula","mqs-theme-solar","mqs-theme-forest","mqs-theme-ocean");
    if(S.settings.theme&&S.settings.theme!=="default")html.classList.add("mqs-theme-"+S.settings.theme);
    var hour=new Date().getHours();html.dataset.mqsTime=hour<6||hour>=19?"night":(hour<10?"morning":(hour>=16?"evening":"day"));
  }
  function backupAll(){
    var pack={version:1,createdAt:Date.now(),data:{}};
    SAVE_KEYS.forEach(function(k){try{var v=localStorage.getItem(k);if(v!==null)pack.data[k]=v;}catch(e){}});
    pack.data[KEY]=JSON.stringify(S);
    try{localStorage.setItem("mz_game_save_backups_v1",JSON.stringify(pack));save();toast("バックアップ完了",Object.keys(pack.data).length+" 個の保存データを保管しました");}catch(e){toast("バックアップ失敗",String(e.message||e));}
  }
  function exportAll(){
    var pack={app:"clickgame-mz",version:1,exportedAt:new Date().toISOString(),data:{}};
    SAVE_KEYS.forEach(function(k){try{var v=localStorage.getItem(k);if(v!==null)pack.data[k]=v;}catch(e){}});
    pack.data[KEY]=JSON.stringify(S);
    var blob=new Blob([JSON.stringify(pack,null,2)],{type:"application/json"});
    var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="clickgame-mz-backup-"+today()+".json";a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  }
  function importAll(file){
    if(!file)return;
    if(file.size>5*1024*1024){toast("読込拒否","ファイルサイズが5MBを超えています");return;}
    var r=new FileReader();r.onload=function(){
      try{
        var pack=JSON.parse(r.result);if(!pack||pack.app!=="clickgame-mz"||!pack.data)throw new Error("対応するMZバックアップではありません");
        SAVE_KEYS.forEach(function(k){if(Object.prototype.hasOwnProperty.call(pack.data,k)){
          var val=String(pack.data[k]);if(k==="your_game_save_MZ_key")JSON.parse(val);else if(val.length>0&&/^[\[{]/.test(val))JSON.parse(val);
        }});
        backupAll();
        SAVE_KEYS.forEach(function(k){if(Object.prototype.hasOwnProperty.call(pack.data,k))localStorage.setItem(k,String(pack.data[k]));});
        toast("復元完了","保存データを復元しました。再読み込みします");setTimeout(function(){location.reload();},800);
      }catch(e){toast("復元失敗",String(e.message||e));}
    };r.onerror=function(){toast("復元失敗","ファイルを読み込めませんでした");};r.readAsText(file);
  }
  function statsText(){
    var energy="-";try{if(window.game)energy=typeof formatValue==="function"?formatValue(game.energy):String(game.energy);}catch(e){}
    return "エネルギー: "+energy+"\n累計タップ: "+S.records.totalTaps+"\nセッションタップ: "+S.records.sessionTaps+"\nボス撃破: "+S.boss.wins+"\nコレクション: "+S.collection.length+"\nペット: "+S.pet.name+" Lv."+S.pet.level;
  }
  function render(){
    var root=document.getElementById("mqsRoot");if(!root||!root.classList.contains("open"))return;
    var pending=S.pendingEvent&&S.pendingEvent.expires>Date.now()?S.pendingEvent:null;
    var hp=Math.max(0,Math.min(100,S.boss.hp/S.boss.max*100));
    var c=S.challenge;var duel=S.duel;
    root.querySelector("#mqsBody").innerHTML=
      '<div class="mqs-tabs"><button data-tab="home">ホーム</button><button data-tab="events">宇宙イベント</button><button data-tab="boss">ボス</button><button data-tab="pets">ペット</button><button data-tab="quests">デイリー</button><button data-tab="challenge">チャレンジ</button><button data-tab="records">記録</button><button data-tab="custom">見た目・操作</button><button data-tab="save">セーブ管理</button></div>'+
      '<section class="mqs-section" data-section="home"><h3>コズミック・ラボ</h3><p>本編のクリック・施設・転生・自動化の仕組みはそのまま。ここから追加システムを遊べます。</p><div class="mqs-grid">'+
      '<article><b>累計タップ</b><strong>'+S.records.totalTaps+'</strong></article><article><b>ペット</b><strong>'+esc(S.pet.name)+' Lv.'+S.pet.level+'</strong></article><article><b>コレクション</b><strong>'+S.collection.length+' 個</strong></article><article><b>ボス撃破</b><strong>'+S.boss.wins+' 回</strong></article><article><b>星座の進行</b><strong>'+S.constellation+' / 12</strong></article><article><b>隠し小惑星</b><strong>'+S.hiddenAsteroids+' 個</strong></article></div><p>現在のイベント: '+(pending?esc(pending.name):'なし')+'</p><button data-act="event-now">イベントを探す</button><button data-act="copy-stats">記録テキストをコピー</button></section>'+
      '<section class="mqs-section" data-section="events" hidden><h3>宇宙イベント・観測日誌</h3><p>イベントは一定間隔で出現。見つけたら報酬とコレクションを獲得できます。</p>'+(pending?'<div class="mqs-card"><b>'+esc(pending.name)+'</b><p>残り '+Math.max(0,Math.ceil((pending.expires-Date.now())/1000))+' 秒</p><button data-act="claim-event">観測して報酬を受け取る</button></div>':'<p>現在イベントはありません。</p><button data-act="event-now">イベントを探す</button>')+'<h4>最近の記録</h4>'+S.events.slice(0,12).map(function(e){return '<div class="mqs-row">'+new Date(e.at).toLocaleString()+' — '+esc(e.label)+'</div>';}).join('')+'</section>'+
      '<section class="mqs-section" data-section="boss" hidden><h3>星喰いボス</h3><p>コアをタップしてボスにダメージを与えよう。</p><div class="mqs-bar"><i style="width:'+hp+'%"></i></div><p>HP '+S.boss.hp+' / '+S.boss.max+'　撃破 '+S.boss.wins+' 回</p><button data-act="boss-hit">追加攻撃</button><button data-act="boss-reset">ボス回復</button></section>'+
      '<section class="mqs-section" data-section="pets" hidden><h3>ペットルーム</h3><div class="mqs-card"><strong class="mqs-pet">✦ '+esc(S.pet.name)+' ✦</strong><p>レベル '+S.pet.level+'　経験値 '+S.pet.xp+'/'+(20+S.pet.level*10)+'</p><input id="mqsPetName" maxlength="18" value="'+esc(S.pet.name)+'" aria-label="ペットの名前"><button data-act="pet-name">名前を変更</button><button data-act="pet-feed">星のおやつをあげる</button><button data-act="pet-play">一緒に遊ぶ</button></div><p>ペットはコアのタップでも成長します。</p></section>'+
      '<section class="mqs-section" data-section="quests" hidden><h3>今日のミッション</h3><div class="mqs-card">コアを100回タップ: '+S.daily.tap+'/100 <button data-act="claim-daily" data-kind="tap" '+(S.daily.tap<100||S.daily.claimed.includes('tap')?'disabled':'')+'>受取</button></div><div class="mqs-card">ミニゲームを1回クリア: '+S.daily.mini+'/1 <button data-act="claim-daily" data-kind="mini" '+(S.daily.mini<1||S.daily.claimed.includes('mini')?'disabled':'')+'>受取</button></div><div class="mqs-card">アップグレード／施設を1回購入: '+S.daily.upgrade+'/1 <button data-act="claim-daily" data-kind="upgrade" '+(S.daily.upgrade<1||S.daily.claimed.includes('upgrade')?'disabled':'')+'>受取</button></div></section>'+
      '<section class="mqs-section" data-section="challenge" hidden><h3>カスタムチャレンジ</h3><p>目標タップ数と制限時間を決めて自分の記録に挑戦。</p><label>目標 <input id="mqsGoal" type="number" min="10" max="100000" value="'+(c.goal||100)+'"></label><label>制限秒数 <input id="mqsTime" type="number" min="10" max="3600" value="'+(c.seconds||60)+'"></label><button data-act="start-challenge">開始</button><p>状態: '+(c.active?'進行中':'待機')+'　現在 '+c.taps+'　ベスト '+c.best+'</p><hr><h4>同じ端末で2人対戦</h4><p>交代制のローカル対戦モード。</p><button data-act="start-duel">対戦開始</button> <button data-act="end-duel" '+(!duel.active?'disabled':'')+'>結果を見る</button> <button data-act="duel-card">結果カードPNG</button><p>状態: '+(duel.active?'P'+duel.player+' の番':'待機')+'　P1 '+duel.score1+' / P2 '+duel.score2+'</p><h4>チャレンジ共有</h4><input id="mqsChallengeCode" aria-label="チャレンジ共有コード" placeholder="共有コードを貼り付け"><button data-act="share-challenge">条件を共有</button><button data-act="import-challenge">コードを読込</button></section>'+
      '<section class="mqs-section" data-section="records" hidden><h3>宇宙記録</h3><pre>'+esc(statsText())+'</pre><p>コレクション '+S.collection.length+' 個 / 観測ログ '+S.events.length+' 件</p><button data-act="copy-stats">記録をコピー</button><button data-act="export-record">記録をJSON保存</button></section>'+
      '<section class="mqs-section" data-section="custom" hidden><h3>表示・操作設定</h3><label>文字サイズ <select id="mqsFont"><option value="90">小</option><option value="100">標準</option><option value="115">大</option><option value="130">特大</option></select></label><label><input type="checkbox" id="mqsContrast" '+(S.settings.contrast?'checked':'')+'>高コントラスト</label><label><input type="checkbox" id="mqsMotion" '+(S.settings.reducedMotion?'checked':'')+'>動きを減らす</label><label><input type="checkbox" id="mqsTargets" '+(S.settings.largeTargets?'checked':'')+'>ボタンを大きく</label><label><input type="checkbox" id="mqsCompact" '+(S.settings.compact?'checked':'')+'>コンパクトUI</label><label>コアの性格 <select id="mqsPersona"><option value="friendly">フレンドリー</option><option value="calm">おだやか</option><option value="energetic">元気</option></select></label><label>テーマ <select id="mqsTheme"><option value="default">標準</option><option value="nebula">星雲</option><option value="solar">太陽</option><option value="forest">森</option><option value="ocean">海</option></select></label><button data-act="save-settings">設定を保存</button><button data-act="theme-preset">現在の設定をプリセット保存</button></section>'+
      '<section class="mqs-section" data-section="save" hidden><h3>セーブ管理・安心機能</h3><p>本体とMZ拡張の保存キーをまとめて扱います。インポート前にバックアップを作成します。</p><button data-act="backup">今すぐバックアップ</button><button data-act="export">全セーブを書き出す</button><label class="mqs-file">JSONから復元 <input id="mqsImport" type="file" accept="application/json"></label><button data-act="restore-last">直前のSuiteバックアップを戻す</button><p class="mqs-note">バックアップはこのブラウザ内に保存されます。別端末へ移す場合は書き出しファイルを使ってください。</p></section>';
    root.querySelectorAll('[data-section]').forEach(function(el){el.hidden=el.dataset.section!==activeTab;});
    root.querySelectorAll('[data-tab]').forEach(function(el){el.classList.toggle('on',el.dataset.tab===activeTab);});
    var font=root.querySelector('#mqsFont');if(font)font.value=String(S.settings.font||100);
    var theme=root.querySelector('#mqsTheme');if(theme)theme.value=S.settings.theme||'default';
    var persona=root.querySelector('#mqsPersona');if(persona)persona.value=S.settings.persona||'friendly';
    applySettings();
  }
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  var activeTab='home';
  function mount(){
    if(document.getElementById('mqsLauncher'))return;
    var style=document.createElement('style');style.id='mqsStyles';style.textContent=`
      #mqsLauncher{position:fixed;right:10px;bottom:14px;z-index:110;background:#0d2d46;color:#a5f3fc;border:1px solid #38bdf8;border-radius:9px;padding:9px 12px;font-weight:900;box-shadow:0 4px 0 #061525;cursor:pointer}
      #mqsRoot{position:fixed;inset:0;z-index:200;background:rgba(2,7,18,.82);display:none;align-items:center;justify-content:center;padding:12px;font:14px/1.5 system-ui,sans-serif;color:#e5f3ff}
      #mqsRoot.open{display:flex}#mqsRoot .mqs-box{width:min(900px,96vw);max-height:90vh;overflow:auto;background:#0d1b2b;border:1px solid #3a7394;border-radius:14px;padding:14px;box-shadow:0 20px 80px #000}
      #mqsRoot h2{margin:0;color:#67e8f9;font-size:20px}#mqsRoot h3{color:#a5f3fc;margin:8px 0}#mqsRoot p{color:#c5d5e4}
      #mqsRoot button,#mqsRoot input,#mqsRoot select{font:inherit}#mqsRoot button{background:#17364d;color:#effaff;border:1px solid #44718d;border-radius:8px;padding:8px 10px;margin:4px;cursor:pointer}#mqsRoot button:disabled{opacity:.4;cursor:not-allowed}
      #mqsRoot input,#mqsRoot select{background:#071321;color:#fff;border:1px solid #496b87;border-radius:6px;padding:7px;max-width:100%}#mqsRoot label{display:inline-flex;align-items:center;gap:8px;margin:6px 10px 6px 0;flex-wrap:wrap}
      #mqsRoot .mqs-head{display:flex;align-items:center;justify-content:space-between;gap:10px}#mqsRoot .mqs-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:10px 0;border-bottom:1px solid #38536a;padding-bottom:8px}#mqsRoot .mqs-tabs button{font-size:12px}#mqsRoot .mqs-tabs button.on{background:#14536a;border-color:#67e8f9}
      #mqsRoot .mqs-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px}#mqsRoot article,#mqsRoot .mqs-card{background:#132b40;border:1px solid #31536e;border-radius:10px;padding:12px;margin:7px 0}#mqsRoot article strong{display:block;font-size:20px;color:#fde68a;margin-top:4px}
      #mqsRoot .mqs-row{padding:5px 0;border-bottom:1px solid #203a52;font-size:12px}#mqsRoot .mqs-bar{height:12px;border-radius:99px;background:#172d40;overflow:hidden}#mqsRoot .mqs-bar i{display:block;height:100%;background:linear-gradient(90deg,#fb7185,#fbbf24);transition:width .15s}#mqsRoot pre{white-space:pre-wrap;background:#081422;padding:12px;border-radius:8px}
      #mqsRoot .mqs-pet{display:block;font-size:25px;color:#fde68a}#mqsRoot .mqs-note{font-size:12px;color:#94a3b8}#mqsRoot .mqs-file input{display:block}
      .mqs-contrast{filter:contrast(1.18)}.mqs-reduced-motion *, .mqs-reduced-motion *:before,.mqs-reduced-motion *:after{animation-duration:.001ms!important;transition-duration:.001ms!important;scroll-behavior:auto!important}
      .mqs-large-targets button,.mqs-large-targets .tab-trigger-button{min-height:44px!important;min-width:44px!important}.mqs-compact .column-left,.mqs-compact .column-center,.mqs-compact .column-right{padding:6px!important}
      .mqs-theme-nebula body{background-color:#10102a!important}.mqs-theme-solar body{background-color:#2b160e!important}.mqs-theme-forest body{background-color:#092219!important}.mqs-theme-ocean body{background-color:#071e32!important}
      html{font-size:var(--mqs-font-scale,100%)}input,textarea,select,[contenteditable=true]{user-select:text!important;-webkit-user-select:text!important}
      #mqsParticleLayer{position:fixed;inset:0;z-index:108;pointer-events:none;overflow:hidden}.mqs-particle{position:fixed;color:#a5f3fc;font-style:normal;font-size:16px;animation:mqsStarFly .7s ease-out forwards;text-shadow:0 0 9px #67e8f9}
      @keyframes mqsStarFly{to{transform:translate(var(--mqs-dx),var(--mqs-dy)) scale(.2) rotate(120deg);opacity:0}}
      .mqs-cps-ring{position:fixed;z-index:107;pointer-events:none;border-radius:50%;background:conic-gradient(#67e8f9 var(--mqs-ring-pct,0%),rgba(103,232,249,.08) 0);mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px));filter:drop-shadow(0 0 5px #22d3ee);transition:opacity .2s}
      html[data-mqs-time="night"] body{background-image:linear-gradient(160deg,rgba(15,23,62,.14),transparent 60%)}
      html[data-mqs-time="morning"] body{background-image:linear-gradient(160deg,rgba(251,191,36,.08),transparent 60%)}
      html[data-mqs-time="evening"] body{background-image:linear-gradient(160deg,rgba(249,115,22,.08),transparent 60%)}
      @media(max-width:620px){#mqsRoot{padding:5px}#mqsRoot .mqs-box{max-height:94vh;padding:9px}#mqsRoot .mqs-head h2{font-size:16px}#mqsRoot .mqs-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}#mqsRoot .mqs-tabs button{margin:1px;padding:7px 4px}}
    `;document.head.appendChild(style);
    var launch=document.createElement('button');launch.id='mqsLauncher';launch.type='button';launch.textContent='✦ COSMIC LAB';launch.addEventListener('click',open);document.body.appendChild(launch);
    var root=document.createElement('div');root.id='mqsRoot';root.setAttribute('aria-hidden','true');root.innerHTML='<div class="mqs-box"><div class="mqs-head"><h2>✦ COSMIC LAB / MZ拡張</h2><button id="mqsClose" type="button">閉じる ×</button></div><div id="mqsBody"></div></div>';document.body.appendChild(root);
    root.addEventListener('click',handleClick);root.addEventListener('change',handleChange);
    root.querySelector('#mqsClose').addEventListener('click',close);
    root.addEventListener('click',function(e){var tab=e.target.closest('[data-tab]');if(tab){activeTab=tab.dataset.tab;render();}});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.classList.contains('open'))close();});
    render();
  }
  function open(){var r=document.getElementById('mqsRoot');if(r){r.classList.add('open');r.setAttribute('aria-hidden','false');r.setAttribute('role','dialog');r.setAttribute('aria-modal','true');render();document.getElementById('mqsClose').focus();}}
  function close(){var r=document.getElementById('mqsRoot');if(r){r.classList.remove('open');r.setAttribute('aria-hidden','true');document.getElementById('mqsLauncher').focus();}}
  function handleClick(e){
    var b=e.target.closest('[data-act]');if(!b)return;var a=b.dataset.act;
    if(a==='event-now')startEvent();
    if(a==='claim-event')claimEvent();
    if(a==='boss-hit'){damageBoss();save();render();}
    if(a==='boss-reset'){S.boss.hp=S.boss.max;save();render();}
    if(a==='pet-name'){var n=document.getElementById('mqsPetName').value.trim();if(n){S.pet.name=n;save();render();}}
    if(a==='pet-feed'){awardEnergy(1);S.pet.xp+=5;if(S.pet.xp>=20+S.pet.level*10){S.pet.xp=0;S.pet.level++;}save();render();toast('ペットルーム','おやつをあげました');}
    if(a==='pet-play'){S.pet.mood='play';S.pet.xp++;save();render();toast('ペット','一緒に遊びました！');}
    if(a==='claim-daily')claimDaily(b.dataset.kind);
    if(a==='start-challenge')startChallenge();
    if(a==='start-duel')startDuel();
    if(a==='end-duel')endDuel();
    if(a==='duel-card')exportDuelCard();
    if(a==='share-challenge')shareChallenge();
    if(a==='import-challenge')importChallenge();
    if(a==='save-settings'){
      var r=document.getElementById('mqsRoot');S.settings.font=Number(r.querySelector('#mqsFont').value)||100;S.settings.theme=r.querySelector('#mqsTheme').value;
      S.settings.contrast=r.querySelector('#mqsContrast').checked;S.settings.reducedMotion=r.querySelector('#mqsMotion').checked;S.settings.largeTargets=r.querySelector('#mqsTargets').checked;S.settings.compact=r.querySelector('#mqsCompact').checked;S.settings.persona=r.querySelector('#mqsPersona').value;save();applySettings();toast('設定','保存しました');render();
    }
    if(a==='theme-preset'){S.themePresets.push({at:Date.now(),settings:Object.assign({},S.settings)});S.themePresets=S.themePresets.slice(-10);save();toast('プリセット','現在のテーマ設定を保存しました');}
    if(a==='backup')backupAll();
    if(a==='export'){window.__mzCsvOrJsonExported=true;exportAll();}
    if(a==='restore-last'){
      try{
        var raw=localStorage.getItem("mz_game_save_backups_v1");if(!raw)throw new Error("バックアップがありません");
        var pack=JSON.parse(raw);if(!pack||!pack.data)throw new Error("バックアップ形式が違います");
        var before={};SAVE_KEYS.forEach(function(k){before[k]=localStorage.getItem(k);});
        try{SAVE_KEYS.forEach(function(k){if(Object.prototype.hasOwnProperty.call(pack.data,k))localStorage.setItem(k,String(pack.data[k]));else localStorage.removeItem(k);});}
        catch(writeErr){SAVE_KEYS.forEach(function(k){try{if(before[k]===null)localStorage.removeItem(k);else localStorage.setItem(k,before[k]);}catch(_){}});throw writeErr;}
        toast("復元","保存データを復元しました");location.reload();
      }catch(err){toast("復元失敗",String(err.message||err));}
    }
    if(a==='copy-stats'){var text=statsText();if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(()=>toast('コピー','記録をコピーしました')).catch(()=>toast('コピー失敗','ブラウザの権限を確認してください'));else toast('コピー未対応','このブラウザではクリップボードを利用できません');}
    if(a==='export-record'){window.__mzCsvOrJsonExported=true;var blob=new Blob([JSON.stringify({stats:statsText(),events:S.events,collection:S.collection},null,2)],{type:'application/json'});var link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='clickgame-mz-records.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
    render();
  }
  function handleChange(e){
    if(e.target.id==='mqsImport')importAll(e.target.files&&e.target.files[0]);
  }
  // Keyboard shortcuts remain owned by the existing MZ controls manager (single dispatch).
  document.addEventListener('pointerdown',function(e){if(e.target&&e.target.closest&&e.target.closest('#coreTrigger'))coreTap(e);},{passive:true});
  document.addEventListener('visibilitychange',function(){if(document.hidden)save();});
  addEventListener('pagehide',save);
  // Hook save to keep an automatically rotating local backup without changing the original save API.
  var hookSave=setInterval(function(){
    if(typeof window.saveGameManual==='function'&&!window.saveGameManual.__mqsWrapped){
      var original=window.saveGameManual;
      var wrapped=function(){var ok=original.apply(this,arguments);if(ok!==false)backupAllSilent();return ok;};
      wrapped.__mqsWrapped=true;window.saveGameManual=wrapped;clearInterval(hookSave);
    }
  },250);
  function backupAllSilent(){try{var snap={at:Date.now(),data:{}};SAVE_KEYS.forEach(function(k){var v=localStorage.getItem(k);if(v!==null)snap.data[k]=v;});localStorage.setItem('mz_game_save_backups_v1',JSON.stringify(snap));}catch(e){}}
  // Timed events use one modest interval, never a permanent animation loop.
  setInterval(function(){if(document.hidden)return;if(!S.pendingEvent&&(!S.lastEventAt||Date.now()-S.lastEventAt>180000)&&Math.random()<0.22)startEvent();if(S.pendingEvent&&S.pendingEvent.expires<Date.now()){S.pendingEvent=null;save();if(document.getElementById('mqsRoot')?.classList.contains('open'))render();}},15000);
  setInterval(function(){
    if(!document.hidden)updateCpsRing();
    if(S.duel.active&&Date.now()-S.duel.startedAt>=S.duel.seconds*1000){if(S.duel.player===1){S.duel.player=2;S.duel.startedAt=Date.now();toast('対戦交代','プレイヤー2の番です');}else endDuel();save();render();}
    if(S.challenge.active&&Date.now()-S.challenge.startedAt>=S.challenge.seconds*1000){S.challenge.active=false;S.challenge.best=Math.max(S.challenge.best,S.challenge.taps);toast('チャレンジ終了',S.challenge.taps+'/'+S.challenge.goal+' タップ');save();render();}
  },500);
  function miniWin(){S.daily.mini++;S.records.miniWins++;if(S.daily.mini>=1&&!S.daily.claimed.includes('mini'))toast('デイリー達成','ミニゲーム1回クリア！');save();render();}
  // Count successful native purchases through the project's own ModAPI callbacks.
  var hooksTimer=setInterval(function(){
    var h=window.ModAPI&&window.ModAPI.hooks;if(!h)return;
    if(Array.isArray(h.onBuyUpgrade)&&!h.onBuyUpgrade.__mqsHook){h.onBuyUpgrade.push(function(){S.daily.upgrade++;save();if(S.daily.upgrade===1)toast("デイリー達成","アップグレード購入！");});h.onBuyUpgrade.__mqsHook=true;}
    if(Array.isArray(h.onBuyFactory)&&!h.onBuyFactory.__mqsHook){h.onBuyFactory.push(function(){S.daily.upgrade++;save();if(S.daily.upgrade===1)toast("デイリー達成","施設購入！");});h.onBuyFactory.__mqsHook=true;}
    clearInterval(hooksTimer);
  },250);
  // Export actions are marked only when the user actually downloads graph data.
  var graphHook=setInterval(function(){
    var api=window.OmegaSyncRecord;if(!api)return;
    ["downloadJSON","downloadCSV"].forEach(function(name){var fn=api[name];if(typeof fn==="function"&&!fn.__mqsWrapped){var wrap=function(){var r=fn.apply(this,arguments);window.__mzCsvOrJsonExported=true;return r;};wrap.__mqsWrapped=true;api[name]=wrap;}});
    if(api.downloadJSON.__mqsWrapped&&api.downloadCSV.__mqsWrapped)clearInterval(graphHook);
  },300);
  addEventListener("resize",updateCpsRing);addEventListener("scroll",updateCpsRing,true);
  setInterval(function(){if(!document.hidden){showSecretAsteroid();updateCpsRing();}},60000);
  // Existing game and mini-game reward paths notify here when available.
  document.addEventListener('mz:minigame-win',miniWin);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  window.MZFeatureSuite={state:S,open:open,close:close,save:save,backup:backupAll,exportAll:exportAll,collect:collect,recordEvent:recordEvent,miniWin:miniWin,coreTap:coreTap,exportDuelCard:exportDuelCard};
})();
