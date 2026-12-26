(function OfflinePack(){
  "use strict";
  function register(){
    if(typeof navigator==="undefined" || !navigator.serviceWorker) return;
    if(location.protocol!=="http:" && location.protocol!=="https:") return;
    navigator.serviceWorker.register("./mz-service-worker.js", {scope:"./"}).then(function(reg){
      window.__mzOfflineRegistration=reg;
      if(typeof createToast==="function") createToast("オフライン", "キャッシュ機能を有効にしました");
    }).catch(function(err){
      console.warn("Service Worker登録失敗:",err);
      window.__mzOfflineError=String(err&&err.message||err);
      if(typeof createToast==="function") createToast("オフライン未対応", "この環境ではキャッシュ登録できませんでした");
    });
  }
  if(document.readyState==="complete") register();
  else addEventListener("load", register);
})();
