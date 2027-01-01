/* OMEGA Quantum Cursor v1 — custom SVG cursor, no images from the legacy cursor pack.
   No canvas, timers, animation loop, external dependencies, or pointer polling. */
(function OMEGAQuantumCursor(){
  'use strict';
  if (window.__OMEGA_QUANTUM_CURSOR_V1__) return;
  window.__OMEGA_QUANTUM_CURSOR_V1__ = true;

  var STORAGE_KEY = 'omega_quantum_cursor_enabled_v1';
  var root = document.documentElement;
  var finePointer = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
  var preferred = true;
  try {
    var stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === '0') preferred = false;
    else if (stored === '1') preferred = true;
  } catch (_) {}

  function isSupported(){ return !finePointer || finePointer.matches; }
  function apply(){
    if (!root) return false;
    var active = preferred && isSupported();
    root.classList.toggle('omega-quantum-cursor-on', active);
    root.dataset.omegaCursor = active ? 'custom' : 'system';
    return active;
  }
  function setEnabled(value){
    preferred = !!value;
    try { window.localStorage.setItem(STORAGE_KEY, preferred ? '1' : '0'); } catch (_) {}
    apply();
    return preferred;
  }
  function toggle(){ return setEnabled(!preferred); }
  function isEnabled(){ return preferred; }
  function isActive(){ return !!(root && root.classList.contains('omega-quantum-cursor-on')); }

  var style = document.createElement('style');
  style.id = 'omega-quantum-cursor-style';
  style.textContent = `
    @media (hover:hover) and (pointer:fine) {
      html.omega-quantum-cursor-on,
      html.omega-quantum-cursor-on body {
        cursor:url("assets/omega-quantum-cursor.png") 3 2, auto !important;
      }
      html.omega-quantum-cursor-on body :is(a[href],button:not(:disabled),[role="button"],[role="tab"],[role="menuitem"],summary,label[for],[data-clickable],[onclick],input[type="button"]:not(:disabled),input[type="submit"]:not(:disabled),input[type="reset"]:not(:disabled),input[type="checkbox"]:not(:disabled),input[type="radio"]:not(:disabled),.card-upgrade-node:not(.state-disabled),.factory-linear-card:not(.state-disabled),.tab-trigger-button,.btn-utility,.btn-action-prestige,.product-btn,.lang-select):not([aria-disabled="true"]),
      html.omega-quantum-cursor-on body :is(a[href],button:not(:disabled),[role="button"],[role="tab"],[role="menuitem"],[data-clickable],[onclick],.card-upgrade-node:not(.state-disabled),.factory-linear-card:not(.state-disabled),.tab-trigger-button,.btn-utility,.product-btn) * {
        cursor:url("assets/omega-quantum-pointer.png") 3 2, pointer !important;
      }
      html.omega-quantum-cursor-on body :is(button:disabled,input:disabled,[aria-disabled="true"],.state-disabled) {
        cursor:not-allowed !important;
      }
      html.omega-quantum-cursor-on body :is(input:not([type="button"]):not([type="submit"]):not([type="reset"]),textarea,select,[contenteditable="true"],[contenteditable=""]) {
        cursor:text !important;
      }
      html.omega-quantum-cursor-on body :is(canvas,iframe) { cursor:inherit; }
    }
  `;
  (document.head || root).appendChild(style);
  apply();

  if (finePointer && typeof finePointer.addEventListener === 'function') {
    finePointer.addEventListener('change', apply);
  } else if (finePointer && typeof finePointer.addListener === 'function') {
    finePointer.addListener(apply);
  }

  window.MZGameCursor = {
    setEnabled:setEnabled,
    toggle:toggle,
    isEnabled:isEnabled,
    isActive:isActive,
    refresh:apply
  };
})();
