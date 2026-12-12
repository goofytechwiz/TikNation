const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const samples = [
 {name:"LunaCreates",initial:"L",caption:"A little color for a cloudy kind of day. 🌈",emoji:"🎨",art:"art-a",likes:128},
 {name:"PixelPilot",initial:"P",caption:"Built this tiny world from a very big idea.",emoji:"🪐",art:"art-b",likes:86},
 {name:"MiaMakesMusic",initial:"M",caption:"Late night melodies. What are you listening to?",emoji:"🎧",art:"art-c",likes:204},
 {name:"TheDailyDoodle",initial:"D",caption:"Reminder: progress is still progress. ✨",emoji:"✏️",art:"art-d",likes:63}
];
const live = [
 {name:"The Cozy Corner",host:"by LunaCreates",emoji:"☕",bg:"#f5d6bf",viewers:"1.2k watching"},
 {name:"Pixel Playground",host:"by PixelPilot",emoji:"🕹️",bg:"#d8d1ff",viewers:"846 watching"},
 {name:"Acoustic Afterhours",host:"by MiaMakesMusic",emoji:"🎸",bg:"#f9dba5",viewers:"2.4k watching"},
 {name:"Creative Check-In",host:"by TheDailyDoodle",emoji:"🌱",bg:"#c8e9d8",viewers:"392 watching"}
];
const communities = [
 {name:"Creative Corner",desc:"Share your work, find inspiration, cheer each other on.",count:"12.8k members",icon:"🎨",color:"#ffe0d4"},
 {name:"Game Makers Guild",desc:"For players, builders, streamers, and dreamers.",count:"8.4k members",icon:"🎮",color:"#e4ddff"},
 {name:"Music Nation",desc:"Discover sounds and connect through music.",count:"6.1k members",icon:"🎵",color:"#ffedbd"},
 {name:"Everyday Positivity",desc:"Little wins, kind words, and good energy.",count:"4.7k members",icon:"🌻",color:"#d9f0df"}
];
let posts = [...samples];
const escaped = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function postCard(p,i){return `<article class="post-card"><div class="post-art ${p.art}">${p.emoji}</div><div class="post-body"><div class="post-author"><span class="mini-avatar">${escaped(p.initial)}</span>${escaped(p.name)}</div><p>${escaped(p.caption)}</p><div class="post-actions"><span>♡ ${p.likes}</span><span>◌ Comment</span><span>↗ Share</span></div></div></article>`}
function renderPosts(){const html=posts.map(postCard).join("");$("#home-feed").innerHTML=html;$("#discover-feed").innerHTML=html}
function renderLive(){const short=live.slice(0,4);$("#home-live").innerHTML=short.map(x=>`<div class="live-person"><div class="live-ring"><div class="live-face">${x.emoji}</div></div><strong>${x.name}</strong><small>${x.viewers}</small></div>`).join("");$("#live-grid").innerHTML=live.map(x=>`<article class="live-card"><div class="live-cover" style="background:${x.bg}">${x.emoji}</div><div class="live-card-body"><strong>${x.name}</strong><p>${x.host}</p><span class="viewers">● ${x.viewers}</span></div></article>`).join("")}
function renderCommunities(){$("#community-list").innerHTML=communities.map((x,i)=>`<article class="community-item"><div class="community-icon" style="background:${x.color}">${x.icon}</div><div class="community-info"><strong>${x.name}</strong><p>${x.desc}</p><small>${x.count}</small></div><button class="join-button" data-join="${i}">Join +</button></article>`).join("")}
function toast(message){const t=$("#toast");t.textContent=message;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2400)}
function go(page){$$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("#main-content").scrollIntoView({behavior:"smooth",block:"start"});if(page==="profile")$$(".nav-item").forEach(b=>b.classList.remove("active"))}
$$("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
$$("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
$("#profile-open").addEventListener("click",()=>go("profile"));
$("#search-toggle").addEventListener("click",()=>{$("#search-panel").classList.toggle("hidden");$("#search-input").focus()});
$("#search-close").addEventListener("click",()=>$("#search-panel").classList.add("hidden"));
$("#search-input").addEventListener("input",e=>{const q=e.target.value.toLowerCase();const found=posts.filter(p=>(p.name+" "+p.caption).toLowerCase().includes(q));$("#discover-feed").innerHTML=found.length?found.map(postCard).join():'<p class="subcopy">No matches yet. Try another search.</p>';go("discover")});
$$(".chip").forEach(c=>c.addEventListener("click",()=>{$$(".chip").forEach(x=>x.classList.remove("selected"));c.classList.add("selected");toast("Showing "+c.textContent+" picks")}));
$("#new-post").addEventListener("click",()=>$("#post-dialog").showModal());
$("#new-video").addEventListener("click",()=>toast("Video uploads are coming in a future build."));
$("#start-live").addEventListener("click",()=>toast("Live broadcasting is currently limited to approved creators."));
$("#edit-profile").addEventListener("click",()=>toast("Profile editing is coming soon."));
$("#post-text").addEventListener("input",e=>$("#char-count").textContent=e.target.value.length+" / 500");
$("#post-form").addEventListener("submit",e=>{if(e.submitter?.value!=="publish")return;e.preventDefault();const caption=$("#post-text").value.trim();if(!caption){toast("Write something before sharing.");return}posts.unshift({name:"MattOnLive",initial:"M",caption,emoji:"✨",art:"art-b",likes:0});renderPosts();$("#post-dialog").close();$("#post-text").value="";$("#char-count").textContent="0 / 500";go("home");toast("Your post is now in your local preview!")});
$("#community-list").addEventListener("click",e=>{const b=e.target.closest("[data-join]");if(!b)return;b.textContent=b.textContent==="Joined ✓"?"Join +":"Joined ✓";b.style.background=b.textContent==="Joined ✓"?"#e5f5eb":"white";b.style.borderColor=b.textContent==="Joined ✓"?"#c6e8d3":"#ffd0c6";toast(b.textContent==="Joined ✓"?"Added to your communities.":"Left the community.")});
renderPosts();renderLive();renderCommunities();
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));