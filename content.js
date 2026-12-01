// FloatStream content script v1.1
// Twitch: native PiP | YouTube/others: browser PiP API
// Respects per-platform toggles set in popup

(function () {
  if (window.__fs_init) return;
  window.__fs_init = true;

  let pipActive = false;
  let videoEl = null;
  let toastTimer = null;
  let shell = null;
  let videoOriginalParent = null;
  let videoOriginalNextSibling = null;
  let videoOriginalStyles = '';
  let isDragging = false, isResizing = false;
  let dragOffX = 0, dragOffY = 0;
  let resizeStartX = 0, resizeStartY = 0, resizeStartW = 0, resizeStartH = 0;

  const isMac = /^Mac/i.test(navigator.userAgentData?.platform || navigator.platform);
  const shortcutLabel = isMac ? '⌘+Shift+F' : 'Alt+Shift+F';

  const DEFAULTS = { w: 420, h: 260, right: 16, bottom: 16 };

  const SITE = (() => {
    const h = location.hostname.replace('www.', '');
    if (h === 'twitch.tv') return 'twitch';
    if (h === 'youtube.com' || h === 'youtu.be') return 'youtube';
    if (h === 'kick.com') return 'kick';
    return 'other';
  })();

  function getSiteLabel() {
    const map = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick', other: location.hostname.replace('www.','') };
    return map[SITE] || SITE;
  }

  // ── Toast ──────────────────────────────────────────────────────
  function toast(icon, msg, duration = 3000) {
    let el = document.getElementById('fs-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fs-toast';
      el.innerHTML = `<span id="fs-toast-icon"></span><span id="fs-toast-msg"></span>`;
      document.body.appendChild(el);
    }
    el.querySelector('#fs-toast-icon').textContent = icon;
    el.querySelector('#fs-toast-msg').textContent = msg;
    el.classList.add('fs-toast-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el && el.classList.remove('fs-toast-show'), duration);
  }

  // ── TWITCH: click their built-in PiP button ────────────────────
  // Twitch has a real PiP button in the player controls.
  // We hover the player to reveal controls, then click it.
  function floatTwitch() {
    // If already in PiP, exit it
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
      toast('↩', 'Exited PiP.');
      return;
    }

    // Step 1: find the video element
    const vid = getBestVideo();
    if (!vid) {
      toast('⚠️', 'Stream not loaded yet, try again in a second.');
      return;
    }

    // Step 2: try to directly call requestPictureInPicture on Twitch's video
    // Twitch sets disablePictureInPicture — we remove that attribute first
    vid.removeAttribute('disablepictureinpicture');
    vid.removeAttribute('x-webkit-airplay');

    // Need user gesture context — we have it since this runs from keydown/click
    vid.requestPictureInPicture()
      .then(() => {
        toast('⏯️', 'Twitch floating!');
        vid.addEventListener('leavepictureinpicture', () => {
          toast('🔙', 'Twitch Floater Closed.');
        }, { once: true });
      })
      .catch(() => {
        // Twitch's video may still resist — try clicking their own PiP button
        clickTwitchPiPButton(vid);
      });
  }

  function clickTwitchPiPButton(vid) {
    // Hover the player first to reveal controls
    const player = document.querySelector('.video-player__container, [data-a-target="video-player"], .video-player');
    if (player) {
      player.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    }

    // Wait a tick for controls to appear, then find and click PiP button
    setTimeout(() => {
      // Twitch's PiP button selectors (they change class names but aria-label is stable)
      const pipBtn =
        document.querySelector('[aria-label="Picture-in-Picture"]') ||
        document.querySelector('[aria-label="Mini Player (p)"]') ||
        document.querySelector('[data-a-target="player-pip-button"]') ||
        document.querySelector('button[aria-label*="icture"]') || // partial match
        document.querySelector('button[aria-label*="Mini"]');

      if (pipBtn) {
        pipBtn.click();
        toast('▶', 'Twitch PiP Launching, press again to float!');
        return;
      }

      // Last resort: force PiP directly on the video element by temporarily
      // overriding the disablePictureInPicture property via Object.defineProperty
      try {
        Object.defineProperty(vid, 'disablePictureInPicture', { get: () => false, configurable: true });
        vid.requestPictureInPicture()
          .then(() => toast('▶', 'Twitch floating!'))
          .catch(() => toast('⚠️', 'Twitch blocked PiP. Try pressing P inside the player.'));
      } catch(e) {
        toast('⚠️', 'Press P inside the Twitch player to activate PiP.');
      }
    }, 300);
  }

  // ── Find best video ────────────────────────────────────────────
  function getBestVideo() {
    const all = Array.from(document.querySelectorAll('video'));
    document.querySelectorAll('iframe').forEach(f => {
      try {
        const d = f.contentDocument || f.contentWindow?.document;
        if (d) all.push(...d.querySelectorAll('video'));
      } catch (e) {}
    });
    if (!all.length) return null;
    return all.sort((a, b) => {
      let sA = 0, sB = 0;
      if (!a.paused && !a.ended) sA += 100;
      if (!b.paused && !b.ended) sB += 100;
      if (a.currentSrc) sA += 20; if (b.currentSrc) sB += 20;
      sA += a.readyState * 5; sB += b.readyState * 5;
      sA += (a.videoWidth * a.videoHeight) / 100000;
      sB += (b.videoWidth * b.videoHeight) / 100000;
      if (a.videoWidth < 50) sA -= 80; if (b.videoWidth < 50) sB -= 80;
      return sB - sA;
    })[0];
  }

  function waitForVideo(cb, attempts = 20, delay = 400) {
    const v = getBestVideo();
    if (v) { cb(v); return; }
    if (attempts <= 0) { toast('⚠️', 'No video found on this page.'); return; }
    setTimeout(() => waitForVideo(cb, attempts - 1, delay), delay);
  }

  // ── Native PiP (YouTube, Kick, etc.) ──────────────────────────
  function floatNativePiP(vid) {
    vid.requestPictureInPicture()
      .then(() => {
        pipActive = true; videoEl = vid;
        toast('▶', 'Floating Video!');
        vid.addEventListener('leavepictureinpicture', () => {
          pipActive = false; videoEl = null;
        }, { once: true });
      })
      .catch(() => domMoveFloat(vid));
  }

  // ── DOM move fallback ──────────────────────────────────────────
  function domMoveFloat(vid) {
    videoEl = vid;
    videoOriginalParent = vid.parentNode;
    videoOriginalNextSibling = vid.nextSibling;
    videoOriginalStyles = vid.getAttribute('style') || '';
    buildShell();
    const wrap = shell.querySelector('#fs-video-wrap');
    wrap.appendChild(vid);
    vid.style.cssText += ';width:100%!important;height:100%!important;object-fit:contain!important;position:static!important;';
    if (vid.paused) vid.play().catch(() => {});
    toast('▶', `Floating — ${shortcutLabel} to restore`);
  }

  function buildShell() {
    if (shell && document.body.contains(shell)) return;
    shell = document.createElement('div'); shell.id = 'fs-shell';
    shell.style.cssText = `right:${DEFAULTS.right}px;bottom:${DEFAULTS.bottom}px;width:${DEFAULTS.w}px;height:${DEFAULTS.h}px;`;
    const toolbar = document.createElement('div'); toolbar.id = 'fs-toolbar';
    const dot = document.createElement('div'); dot.id = 'fs-dot';
    const label = document.createElement('div'); label.id = 'fs-label';
    label.textContent = location.hostname.replace('www.','');
    const muteBtn    = makeBtn('fs-mute','🔊','Mute',()=>{ if(videoEl){videoEl.muted=!videoEl.muted;muteBtn.textContent=videoEl.muted?'🔇':'🔊';}});
    const restoreBtn = makeBtn('fs-restore','↩','Restore',restoreVideo);
    const closeBtn   = makeBtn('fs-close','✕','Close',()=>destroyShell(true));
    toolbar.append(dot,label,muteBtn,restoreBtn,closeBtn);
    const wrap = document.createElement('div'); wrap.id = 'fs-video-wrap';
    const rh = document.createElement('div'); rh.id = 'fs-resize';
    shell.append(toolbar,wrap,rh);
    document.body.appendChild(shell);
    setupDrag(toolbar); setupResize(rh);
  }

  function makeBtn(id,text,title,onClick){
    const b=document.createElement('button');
    b.className='fs-tbtn';b.id=id;b.textContent=text;b.title=title;
    b.addEventListener('click',e=>{e.stopPropagation();onClick();});
    return b;
  }

  function restoreVideo() {
    if (pipActive || document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(()=>{});
      pipActive=false; toast('↩','Restored.'); return;
    }
    if (!videoEl||!videoOriginalParent){destroyShell(false);return;}
    if (videoOriginalNextSibling&&videoOriginalNextSibling.parentNode===videoOriginalParent)
      videoOriginalParent.insertBefore(videoEl,videoOriginalNextSibling);
    else videoOriginalParent.appendChild(videoEl);
    if (videoOriginalStyles) videoEl.setAttribute('style',videoOriginalStyles);
    else videoEl.removeAttribute('style');
    if (videoEl.paused) videoEl.play().catch(()=>{});
    destroyShell(false); toast('↩','Restored.');
  }

  function destroyShell(moveBack) {
    if (moveBack&&videoEl&&videoOriginalParent) {
      const wrap=shell&&shell.querySelector('#fs-video-wrap');
      if (wrap&&wrap.contains(videoEl)) {
        if (videoOriginalNextSibling&&videoOriginalNextSibling.parentNode===videoOriginalParent)
          videoOriginalParent.insertBefore(videoEl,videoOriginalNextSibling);
        else videoOriginalParent.appendChild(videoEl);
        if (videoOriginalStyles) videoEl.setAttribute('style',videoOriginalStyles);
        else videoEl.removeAttribute('style');
      }
    }
    if (shell){shell.remove();shell=null;}
    videoEl=null;videoOriginalParent=null;videoOriginalNextSibling=null;pipActive=false;
  }

  function setupDrag(handle){
    handle.addEventListener('mousedown',e=>{
      if(e.button!==0)return; isDragging=true;
      const r=shell.getBoundingClientRect();
      dragOffX=e.clientX-r.left;dragOffY=e.clientY-r.top;
      shell.style.left=r.left+'px';shell.style.top=r.top+'px';
      shell.style.right='auto';shell.style.bottom='auto';
      e.preventDefault();
    });
    document.addEventListener('mousemove',onMouseMove);
    document.addEventListener('mouseup',onMouseUp);
  }

  function onMouseMove(e){
    if(isDragging&&shell){
      shell.style.left=Math.max(0,Math.min(e.clientX-dragOffX,window.innerWidth-shell.offsetWidth))+'px';
      shell.style.top=Math.max(0,Math.min(e.clientY-dragOffY,window.innerHeight-shell.offsetHeight))+'px';
    }
    if(isResizing&&shell){
      shell.style.width=Math.max(240,resizeStartW+e.clientX-resizeStartX)+'px';
      shell.style.height=Math.max(140,resizeStartH+e.clientY-resizeStartY)+'px';
    }
  }

  function onMouseUp(){ isDragging=false;isResizing=false; }

  function setupResize(handle){
    handle.addEventListener('mousedown',e=>{
      isResizing=true;
      resizeStartX=e.clientX;resizeStartY=e.clientY;
      resizeStartW=shell.offsetWidth;resizeStartH=shell.offsetHeight;
      e.preventDefault();e.stopPropagation();
    });
  }

  // ── Main entry ────────────────────────────────────────────────
  function floatVideo() {
    // Check if this platform is enabled in popup toggles
    const platformKey = SITE === 'other' ? 'other' : SITE;
    chrome.storage.local.get('enabledPlatforms', (data) => {
      const enabled = data.enabledPlatforms || { twitch: true, youtube: true, kick: true, other: true };
      if (enabled[platformKey] === false) {
        toast('🚫', `FloatStream disabled for ${getSiteLabel()}. Enable it in the extension popup.`);
        return;
      }
      _doFloat();
    });
  }

  function _doFloat() {
    if (SITE === 'twitch') { floatTwitch(); return; }
    if (pipActive||(shell&&document.body.contains(shell))){ restoreVideo(); return; }
    toast('🔍','Finding video…',5000);
    waitForVideo(vid => {
      if (document.pictureInPictureEnabled) floatNativePiP(vid);
      else domMoveFloat(vid);
    });
  }

  // ── Messages & keybind ────────────────────────────────────────
  chrome.runtime.onMessage.addListener(msg => { if (msg.action==='float') floatVideo(); });

  document.addEventListener('keydown', e => {
    const matchesModifier = isMac ? e.metaKey && !e.altKey : e.altKey && !e.metaKey;
    if (matchesModifier && e.shiftKey && !e.ctrlKey && e.key.toLowerCase() === 'f') {
      const a = document.activeElement;
      if (a && (a.tagName==='INPUT' || a.tagName==='TEXTAREA' || a.isContentEditable)) return;
      e.preventDefault();
      floatVideo();}
  });

})();
