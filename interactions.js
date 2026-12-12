/* TikNation interaction safety net. Loaded before the main app. */
(() => {
  "use strict";
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const toast = message => {
    let node=$("#toast");
    if (!node) { node=document.createElement("div"); node.id="toast"; node.className="toast"; node.setAttribute("role","status"); document.body.appendChild(node); }
    node.textContent=message; node.classList.add("show"); clearTimeout(node.__hideTimer);
    node.__hideTimer=setTimeout(()=>node.classList.remove("show"),2400);
  };
  const go = page => {
    const target=$("#page-"+page); if (!target) return;
    $$(".page").forEach(section=>section.classList.toggle("active",section===target));
    $$(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page===page));
    if(page==="profile") $$(".nav-item").forEach(button=>button.classList.remove("active"));
    $("#main-content")?.scrollIntoView({behavior:"smooth",block:"start"});
  };
  const open = id => { const d=$("#"+id); if(d&&!d.open&&typeof d.showModal==="function") d.showModal(); };
  document.addEventListener("click", event => {
    const button=event.target.closest("button, [data-go]"); if(!button) return;
    const page=button.dataset.page||button.dataset.go;
    if(page){event.preventDefault();event.stopImmediatePropagation();go(page);return;}
    if(button.id==="profile-open"){event.preventDefault();event.stopImmediatePropagation();go("profile");return;}
    if(button.id==="auth-open"){event.preventDefault();event.stopImmediatePropagation();const dialog=$("#auth-dialog");const title=$("#auth-title");const intro=$("#auth-intro");const message=$("#auth-message");const submit=$("#auth-submit");const switchCopy=$("#auth-switch-copy");const switchButton=$("#auth-switch");const signup=$("#signup-fields");if(title)title.textContent="Welcome back";if(intro)intro.textContent="Sign in to share creations and make your profile yours.";if(message)message.textContent="";if(submit)submit.textContent="Sign in ↗";if(switchCopy)switchCopy.textContent="New to TikNation?";if(switchButton)switchButton.textContent="Create an account";if(signup)signup.classList.add("hidden");if(dialog&&!dialog.open&&typeof dialog.showModal==="function")dialog.showModal();return;}
    if(button.id==="search-toggle"){event.preventDefault();event.stopImmediatePropagation();$("#search-panel")?.classList.toggle("hidden");$("#search-input")?.focus();return;}
    if(button.id==="search-close"){event.preventDefault();event.stopImmediatePropagation();$("#search-panel")?.classList.add("hidden");return;}
    if(button.id==="new-post"){event.preventDefault();event.stopImmediatePropagation();open("post-dialog");return;}
    if(button.id==="new-video"){event.preventDefault();event.stopImmediatePropagation();toast("Video uploads are coming in a future build.");return;}
    if(button.id==="start-live"){event.preventDefault();event.stopImmediatePropagation();toast("Live broadcasting is currently limited to approved creators.");return;}
    if(button.id==="auth-close"){event.preventDefault();event.stopImmediatePropagation();$("#auth-dialog")?.close();return;}
    if(button.id==="profile-close"){event.preventDefault();event.stopImmediatePropagation();$("#profile-dialog")?.close();return;}
    if(button.classList.contains("chip")){event.preventDefault();event.stopImmediatePropagation();$$(".chip").forEach(c=>c.classList.toggle("selected",c===button));toast("Showing "+button.textContent.trim()+" picks");return;}
    if(button.matches("[data-join]")){event.preventDefault();event.stopImmediatePropagation();const joined=button.textContent.trim()!=="Joined ✓";button.textContent=joined?"Joined ✓":"Join +";button.style.background=joined?"#e5f5eb":"white";button.style.borderColor=joined?"#c6e8d3":"#ffd0c6";toast(joined?"Added to your communities.":"Left the community.");}
  }, true);
  document.addEventListener("submit", event=>{
    if(event.target?.id!=="auth-form") return;
    // Prevent a native form navigation if the application submit handler failed to attach.
    event.preventDefault();
    queueMicrotask(()=>{
      if(event.__tiknationAuthHandled) return;
      const message=$("#auth-message");
      if(message){message.textContent="TikNation's sign-in code did not start correctly. Please refresh the page and try again.";message.classList.add("error");}
      console.error("TikNation: auth form submitted without the application handler.");
    });
  }, true);
  document.addEventListener("input", event=>{
    if(event.target.id==="search-input"){const q=event.target.value.toLowerCase().trim();const cards=$$("#discover-feed .post-card");cards.forEach(card=>card.hidden=!!q&&!card.textContent.toLowerCase().includes(q));}
    if(event.target.id==="post-text"){const count=$("#char-count");if(count)count.textContent=event.target.value.length+" / 500";}
  }, true);
  window.addEventListener("error",event=>console.error("TikNation app error:",event.message,event.filename,event.lineno));
  window.addEventListener("unhandledrejection",event=>console.error("TikNation background task failed:",event.reason));
})();