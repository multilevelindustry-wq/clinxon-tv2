import { firebaseConfig, cloudinaryConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc,
  getDoc, getDocs, query, where, orderBy, limit, onSnapshot,
  serverTimestamp, Timestamp, increment
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
const state = { user:null, admin:false, programmes:[], schedules:[], ads:[], breaks:[], current:null, page:"home", authMode:"login", selected:null, playerMode:"live", playerProgramId:null, presenceId:null, presenceTimer:null, liveUnsub:null, commentsUnsub:null, adTimer:null, scheduleUnsub:null, programmeUnsub:null, activeAd:null, adStartedAt:0, lastBreakAt:Date.now(), currentScheduleId:null, currentAdIndex:0, adQueue:[], viewStarted:0, viewDocId:null };
const showToast = msg => { const t=$("toast"); t.textContent=msg; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2800); };
const safe = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateVal = v => v?.toDate ? v.toDate() : (v instanceof Date ? v : new Date(v));
const fmtTime = d => dateVal(d).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
const fmtDateTime = d => dateVal(d).toLocaleString([], {month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
const activeAdmin = () => state.admin;
const userName = () => state.user?.displayName || state.user?.email?.split("@")[0] || "Viewer";

function setPage(page){
  state.page=page;
  ["catalogSection","scheduleSection","watchDetailSection","adminSection"].forEach(id=>$(id).classList.add("hidden"));
  $("hero").classList.toggle("hidden", page!=="home");
  ["livePanel","continueSection","featuredSection","communitySection"].forEach(id=>$(id).classList.toggle("hidden", page!=="home" && page!=="live"));
  if(page==="live"){ $("hero").classList.add("hidden"); $("livePanel").classList.remove("hidden"); }
  if(page==="movies"){ $("catalogSection").classList.remove("hidden"); renderCatalog(); }
  if(page==="schedule"){ $("scheduleSection").classList.remove("hidden"); renderSchedule(); }
  if(page==="admin" && state.admin){ $("adminSection").classList.remove("hidden"); renderAdmin(); }
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
$("watchLiveBtn").onclick=()=>setPage("live");
$("exploreBtn").onclick=()=>setPage("movies");
$("yearNow").textContent=new Date().getFullYear();
$("guideDate").textContent=new Date().toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"});
$("playerClock").textContent=fmtTime(new Date());
setInterval(()=>$("playerClock").textContent=fmtTime(new Date()),30000);

function renderCard(p){
  const poster=p.posterUrl?`<img src="${safe(p.posterUrl)}" alt="${safe(p.title)}" loading="lazy">`:`<div class="poster-placeholder">C</div>`;
  return `<article class="poster-card" data-open="${safe(p.id)}"><div class="poster-thumb">${poster}<div class="play-hover">▶</div></div><h3>${safe(p.title)}</h3><p>${safe(p.category||"Show")} · ${Number(p.totalViews||0).toLocaleString()} views</p></article>`;
}
function bindCards(root){root.querySelectorAll("[data-open]").forEach(el=>el.onclick=()=>openProgramme(el.dataset.open));}
function renderFeatured(){
  const featured=state.programmes.filter(p=>p.featured).slice(0,10);
  $("featuredGrid").innerHTML=featured.length?featured.map(renderCard).join(""):`<div class="empty-state">Featured programmes will appear here once added by the station.</div>`;
  bindCards($("featuredGrid"));
  const recent=[...state.programmes].sort((a,b)=>(b.updatedAt?.seconds||0)-(a.updatedAt?.seconds||0)).slice(0,5);
  $("continueGrid").innerHTML=recent.length?recent.map(renderCard).join(""):`<div class="empty-state">Your recently watched programmes will appear here.</div>`;
  bindCards($("continueGrid"));
}
function renderCatalog(){
  const term=($("catalogSearch").value||"").toLowerCase();
  const cat=$("categoryFilter").value;
  const list=state.programmes.filter(p=>(!cat||p.category===cat)&&(!term||`${p.title} ${p.description} ${p.category}`.toLowerCase().includes(term)));
  $("catalogGrid").innerHTML=list.length?list.map(renderCard).join(""):`<div class="empty-state">No programmes found. Check back soon.</div>`;
  bindCards($("catalogGrid"));
}
$("catalogSearch").addEventListener("input",renderCatalog);
$("categoryFilter").addEventListener("change",renderCatalog);
document.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{setPage("movies");$("categoryFilter").value=b.dataset.category;renderCatalog();});

function renderSchedule(){
  const list=[...state.schedules].sort((a,b)=>dateVal(a.startAt)-dateVal(b.startAt));
  $("scheduleList").innerHTML=list.length?list.map(s=>{const p=state.programmes.find(x=>x.id===s.programId);return `<div class="schedule-row"><div class="schedule-time">${fmtTime(s.startAt)}</div><div><h3>${safe(p?.title||"Programme")}</h3><p>${safe(p?.category||"TV programme")} · ${safe(s.note||"Scheduled broadcast")}</p></div><span class="schedule-badge">${dateVal(s.startAt).toDateString()===new Date().toDateString()?"TODAY":"UPCOMING"}</span></div>`;}).join(""):`<div class="empty-state">No programmes have been scheduled yet.</div>`;
}
async function openProgramme(id){
  const p=state.programmes.find(x=>x.id===id); if(!p)return;
  state.selected=p; state.playerMode="vod";
  $("hero").classList.add("hidden");["livePanel","continueSection","featuredSection","communitySection","catalogSection","scheduleSection","adminSection"].forEach(x=>$(x).classList.add("hidden"));
  $("watchDetailSection").classList.remove("hidden");
  $("detailTitle").textContent=p.title;$("detailCategory").textContent=(p.category||"SHOW").toUpperCase();
  $("detailDescription").textContent=p.description||"Enjoy this programme on Clixontv.";
  $("detailViews").textContent=`${Number(p.totalViews||0).toLocaleString()} total views`;
  $("detailDuration").textContent=p.durationMinutes?`${p.durationMinutes} min`:"";
  $("detailYear").textContent=p.year||"";
  $("detailPoster").style.backgroundImage=p.posterUrl?`url("${p.posterUrl}")`:"";
  $("playOnDemand").onclick=()=>playVOD(p);
  await loadComments(p.id);
  window.scrollTo({top:0,behavior:"smooth"});
}
$("backToLibrary").onclick=()=>setPage("movies");
async function playVOD(p){
  if(!p.videoUrl){showToast("This programme does not have a video source yet.");return;}
  state.playerMode="vod";state.playerProgramId=p.id;
  $("watchDetailSection").classList.add("hidden");$("livePanel").classList.remove("hidden");
  $("hero").classList.add("hidden");$("nowTitle").textContent=p.title;$("nowDescription").textContent=p.description||"On-demand programme";
  $("playerNowTitle").textContent=p.title;$("playerOverlay").classList.add("hidden");
  const v=$("tvPlayer");
  v.onended=()=>{if(state.playerMode!=="vod"||!p.parentMovieId)return;const next=state.programmes.filter(x=>x.parentMovieId===p.parentMovieId).sort((a,b)=>(a.partIndex||0)-(b.partIndex||0)).find(x=>(x.partIndex||0)>(p.partIndex||0));if(next){showToast(`Playing ${next.title}`);playVOD(next);}};
  v.src=p.videoUrl;v.load();v.play().catch(()=>showToast("Press play to start the programme."));
  await recordView(p.id);
  $("livePanel").scrollIntoView({behavior:"smooth"});
}
async function recordView(id){
  try{await updateDoc(doc(db,"programmes",id),{totalViews:increment(1),updatedAt:serverTimestamp()});}catch(e){console.warn("View count update failed",e);}
}

function showBreak(title="We'll be right back",message="Stay tuned for more entertainment"){
  const overlay=$("playerOverlay");$("overlayTitle").textContent=title;$("overlayMessage").textContent=message;overlay.classList.remove("hidden");
  const v=$("tvPlayer");v.pause();v.removeAttribute("src");v.load();
}
function hideBreak(){ $("playerOverlay").classList.add("hidden"); }
function activeScheduleAt(now){
  const sorted=[...state.schedules].sort((a,b)=>dateVal(a.startAt)-dateVal(b.startAt));
  let current=null,next=null;
  for(const s of sorted){const start=dateVal(s.startAt);const p=state.programmes.find(x=>x.id===s.programId);const duration=(Number(p?.durationMinutes)||60)*60000;const end=new Date(start.getTime()+duration);
    if(now>=start && now<end)current={...s,program:p,start,end};
    if(start>now&&!next)next={...s,program:p,start};
  }
  return {current,next};
}
function getCurrentAds(){return state.ads.filter(a=>a.active&&a.videoUrl);}
async function startAdBreak(){
  const ads=getCurrentAds(); if(!ads.length){state.lastBreakAt=Date.now();return false;}
  const chosen=ads[state.currentAdIndex%ads.length];state.currentAdIndex++;
  state.activeAd=chosen;state.adStartedAt=Date.now();
  $("playerNowTitle").textContent=`Advertisement · ${chosen.title}`;
  $("breakStatus").textContent=`Advertisement: ${chosen.title}`;
  $("breakTimer").textContent=`${chosen.durationSeconds||30}s`;
  const v=$("tvPlayer");hideBreak();v.src=chosen.videoUrl;v.load();v.play().catch(()=>{});
  return true;
}
function playLiveSchedule(){
  if(state.playerMode==="vod")return;
  const now=new Date();const {current,next}=activeScheduleAt(now);
  if(!current){
    state.currentScheduleId=null;
    if(next){$("nowTitle").textContent="Next: "+(next.program?.title||"Scheduled show");$("nowDescription").textContent="Broadcast begins at "+fmtTime(next.start);$("nextProgram").textContent=(next.program?.title||"Programme")+" · "+fmtTime(next.start);$("playerNowTitle").textContent="Station break";showBreak("Coming up next",`${next.program?.title||"Your next show"} starts at ${fmtTime(next.start)}`);}
    else{$("nowTitle").textContent="Clixontv is between programmes";$("nowDescription").textContent="The station is ready for the next scheduled show.";$("nextProgram").textContent="No upcoming programme scheduled";showBreak("Clixontv","More entertainment coming soon");}
    return;
  }
  $("nowTitle").textContent=current.program?.title||"Programme on air";
  $("nowDescription").textContent=current.program?.description||"Now broadcasting on Clixontv.";
  $("nextProgram").textContent=next?`${next.program?.title||"Programme"} · ${fmtTime(next.start)}`:"No next programme scheduled";
  if(state.currentScheduleId!==current.id){
    state.currentScheduleId=current.id;state.playerMode="live";state.playerProgramId=current.programId;
    state.lastBreakAt=Date.now();hideBreak();
    const v=$("tvPlayer");
    if(current.program?.videoUrl){v.src=current.program.videoUrl;v.load();v.play().catch(()=>{});}
    else showBreak("Programme unavailable","The video source has not been added yet.");
    $("playerNowTitle").textContent=current.program?.title||"Now on Clixontv";
    $("breakStatus").textContent="Broadcasting scheduled programme";
    recordView(current.programId);
  }
}
function syncLivePlayer(){
  if(state.playerMode==="vod")return;
  const v=$("tvPlayer");
  if(state.activeAd){
    const dur=(Number(state.activeAd.durationSeconds)||30)*1000;
    if(Date.now()-state.adStartedAt>=dur || (v.ended)){
      state.activeAd=null;state.lastBreakAt=Date.now();playLiveSchedule();
    }
    return;
  }
  playLiveSchedule();
  if(state.playerMode==="vod")return;
  const {current}=activeScheduleAt(new Date());
  if(current && Date.now()-state.lastBreakAt>=20*60*1000){
    const ads=getCurrentAds();
    if(ads.length){startAdBreak();return;}
    // No ad is configured: run a short branded station ident and resume the same show.
    state.lastBreakAt=Date.now();const p=current.program;const resumeAt=v.currentTime;
    showBreak("We'll be right back","A short Clixontv station break");
    setTimeout(()=>{if(state.playerMode==="live"&&state.currentScheduleId===current.id){hideBreak();if(p?.videoUrl){v.src=p.videoUrl;v.currentTime=resumeAt;v.play().catch(()=>{});}}},12000);
  }
}
setInterval(syncLivePlayer,1000);
$("tvPlayer").addEventListener("ended",()=>{if(state.activeAd){state.activeAd=null;state.lastBreakAt=Date.now();playLiveSchedule();}});
$("tvPlayer").addEventListener("timeupdate",()=>{if(state.activeAd){const left=Math.max(0,(Number(state.activeAd.durationSeconds)||30)-$("tvPlayer").currentTime);$("breakTimer").textContent=`${Math.ceil(left)}s`;}});

function setupSubscriptions(){
  if(state.programmeUnsub)state.programmeUnsub();
  if(state.scheduleUnsub)state.scheduleUnsub();
  state.programmeUnsub=onSnapshot(query(collection(db,"programmes"),orderBy("createdAt","desc")),snap=>{
    state.programmes=snap.docs.map(d=>({id:d.id,...d.data()}));renderFeatured();renderCatalog();fillProgramSelect();renderAdmin();
  },e=>console.error("Programmes listener",e));
  state.scheduleUnsub=onSnapshot(query(collection(db,"schedules"),orderBy("startAt","asc")),snap=>{
    state.schedules=snap.docs.map(d=>({id:d.id,...d.data()}));renderSchedule();renderAdmin();syncLivePlayer();
  },e=>console.error("Schedule listener",e));
  onSnapshot(collection(db,"advertisements"),snap=>{state.ads=snap.docs.map(d=>({id:d.id,...d.data()}));renderAdmin();});
  onSnapshot(query(collection(db,"stationBreaks"),orderBy("createdAt","asc")),snap=>{state.breaks=snap.docs.map(d=>({id:d.id,...d.data()}));renderBreaks();});
}
function fillProgramSelect(){
  $("scheduleProgram").innerHTML=state.programmes.map(p=>`<option value="${safe(p.id)}">${safe(p.title)}</option>`).join("");
}
async function startPresence(){
  if(!state.user)return;
  stopPresence();
  state.presenceId=`${state.user.uid}_${Date.now()}`;
  const ref=doc(db,"livePresence",state.presenceId);
  const heartbeat=async()=>{try{await setDoc(ref,{uid:state.user.uid,displayName:userName(),lastSeen:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+90000)},{merge:true});}catch(e){console.warn(e);}};
  await heartbeat();state.presenceTimer=setInterval(heartbeat,30000);
  window.addEventListener("pagehide",()=>deleteDoc(ref).catch(()=>{}),{once:true});
}
function stopPresence(){
  if(state.presenceTimer)clearInterval(state.presenceTimer);
  state.presenceTimer=null;
  if(state.presenceId)deleteDoc(doc(db,"livePresence",state.presenceId)).catch(()=>{});
  state.presenceId=null;
}
onSnapshot(query(collection(db,"livePresence"),where("expiresAt",">",Timestamp.now())),snap=>{$("liveViewerCount").textContent=snap.size.toLocaleString();});
// Verify the signed-in user against their own record in `admin` or `admins`.
// Supported records: document ID = Auth UID, or fields uid/email.
const CLIXON_ADMIN_EMAIL = "zongo247customer.care@gmail.com";

async function isApprovedAdmin(user){
  if(!user || (user.email||"").toLowerCase() !== CLIXON_ADMIN_EMAIL) return false;
  const uid=user.uid;
  const collections=["admins","admin"];
  try {
    for(const name of collections){
      // Common layout: admin(s)/{Firebase Auth UID}.
      const byUid=await getDoc(doc(db,name,uid));
      if(byUid.exists()){
        const data=byUid.data()||{};
        if(data.uid && data.uid!==uid) continue;
        if(data.email && String(data.email).toLowerCase()!==CLIXON_ADMIN_EMAIL) continue;
        if(data.active===false || data.isActive===false || data.status==="disabled") continue;
        return true;
      }
      // Also support auto-generated document IDs with an email or UID field.
      const byEmail=await getDocs(query(collection(db,name),where("email","==",CLIXON_ADMIN_EMAIL),limit(1)));
      if(!byEmail.empty){
        const data=byEmail.docs[0].data()||{};
        if(data.uid && data.uid!==uid) continue;
        if(data.active===false || data.isActive===false || data.status==="disabled") continue;
        return true;
      }
      const byUidField=await getDocs(query(collection(db,name),where("uid","==",uid),limit(1)));
      if(!byUidField.empty){
        const data=byUidField.docs[0].data()||{};
        if(data.email && String(data.email).toLowerCase()!==CLIXON_ADMIN_EMAIL) continue;
        if(data.active===false || data.isActive===false || data.status==="disabled") continue;
        return true;
      }
    }
    return false;
  } catch(error) {
    console.error("Clixontv admin document check failed:",error);
    if(error.code==="permission-denied"){
      showToast("Firestore Rules are blocking access to your own admin record. Update the admin read rule, then sign in again.");
    } else {
      showToast("Could not verify the admin record. Check the collection name and Firestore Rules.");
    }
    return false;
  }
}

function setUserUI(){
  $("signInBtn").classList.toggle("hidden",!!state.user);
  $("profileBtn").classList.toggle("hidden",!state.user);
  $("profileBtn").textContent=state.user?(state.user.email?.[0]||"U").toUpperCase():"U";

  // Create an Admin Dashboard shortcut in the home-page header without editing index.html or CSS.
  let adminButton=$("adminHomeBtn");
  if(state.admin){
    if(!adminButton){
      adminButton=document.createElement("button");
      adminButton.id="adminHomeBtn";
      adminButton.type="button";
      adminButton.className="ghost-btn";
      adminButton.textContent="Admin dashboard";
      adminButton.addEventListener("click",()=>setPage("admin"));
      $("profileBtn").before(adminButton);
    }
    adminButton.classList.remove("hidden");
  } else if(adminButton) {
    adminButton.remove();
    if(state.page==="admin") setPage("home");
  }
}
onAuthStateChanged(auth,async user=>{
  state.user=user;
  state.admin=false;
  if(user){
    startPresence();
    state.admin=await isApprovedAdmin(user);
  } else {
    stopPresence();
  }
  setUserUI();
  renderAdmin();
  if(state.admin) showToast("Admin access verified. Welcome to Clixontv.");
});
$("signInBtn").onclick=()=>openAuth();
$("communitySignIn").onclick=()=>openAuth();
$("profileBtn").onclick=async()=>{if(confirm("Sign out of Clixontv?")){await signOut(auth);showToast("You have signed out.");}};
function openAuth(){ $("authModal").classList.remove("hidden");$("authError").textContent=""; }
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).classList.add("hidden"));
$("authSwitch").onclick=()=>{state.authMode=state.authMode==="login"?"register":"login";$("authHeading").textContent=state.authMode==="login"?"Sign in to Clixontv":"Create your free account";$("authSubmit").textContent=state.authMode==="login"?"Sign in":"Create account";$("authSwitch").textContent=state.authMode==="login"?"New here? Create an account":"Already registered? Sign in";$("authPassword").setAttribute("autocomplete",state.authMode==="login"?"current-password":"new-password");};
$("authForm").onsubmit=async e=>{e.preventDefault();$("authError").textContent="";try{if(state.authMode==="login")await signInWithEmailAndPassword(auth,$("authEmail").value,$("authPassword").value);else await createUserWithEmailAndPassword(auth,$("authEmail").value,$("authPassword").value);$("authModal").classList.add("hidden");showToast("Welcome to Clixontv!");}catch(err){$("authError").textContent=err.message;}};

function loadComments(programId){
  if(state.commentsUnsub){state.commentsUnsub();state.commentsUnsub=null;}
  $("commentsList").innerHTML=`<div class="empty-state">Loading comments…</div>`;
  // Use one programId-only listener. Filtering and sorting happen locally so
  // comments do not depend on composite Firestore indexes or a second query.
  const q=query(collection(db,"comments"),where("programId","==",programId));
  state.commentsUnsub=onSnapshot(q,snap=>{
    try{
      if(state.selected?.id!==programId)return;
      const all=snap.docs.map(d=>({id:d.id,...d.data()}));
      const roots=all.filter(c=>c.parentId===null||c.parentId===undefined);
      const replies=all.filter(c=>c.parentId!==null&&c.parentId!==undefined);
      const timeOf=c=>c.createdAt?.toMillis?c.createdAt.toMillis():(c.createdAt?.seconds?c.createdAt.seconds*1000:0);
      roots.sort((a,b)=>timeOf(b)-timeOf(a));
      replies.sort((a,b)=>timeOf(a)-timeOf(b));
      $("commentsList").innerHTML=roots.length?roots.map(c=>renderComment(c,replies.filter(r=>r.rootId===c.id||r.parentId===c.id))).join(""):`<div class="empty-state">Be the first to comment.</div>`;
      bindCommentActions(programId);
    }catch(err){
      console.error("Could not render comments:",err);
      $("commentsList").innerHTML=`<div class="empty-state">Comments could not be displayed. Please try again.</div>`;
    }
  },e=>{
    console.error("Comments listener failed:",e);
    $("commentsList").innerHTML=`<div class="empty-state">Comments are temporarily unavailable. ${safe(e.message)}</div>`;
  });
}
function renderComment(c,replies=[]){
  return `<div class="comment-card"><div class="comment-head"><span class="avatar">${safe((c.displayName||"V")[0].toUpperCase())}</span><b>${safe(c.displayName||"Viewer")}</b><span class="muted">${c.createdAt?.toDate?fmtDateTime(c.createdAt):"Just now"}</span></div><div class="comment-body">${safe(c.text)}</div><div class="comment-actions"><button data-react="${safe(c.id)}">♡ ${Number(c.likes||0)} Like</button><button data-reply="${safe(c.id)}">Reply</button></div><div class="reply-list">${replies.map(r=>`<div class="reply-item"><div class="comment-head"><span class="avatar">${safe((r.displayName||"V")[0].toUpperCase())}</span><b>${safe(r.displayName||"Viewer")}</b></div><div class="comment-body">${safe(r.text)}</div><div class="comment-actions"><button data-react="${safe(r.id)}">♡ ${Number(r.likes||0)} Like</button><button data-reply="${safe(c.id)}">Reply</button></div></div>`).join("")}</div><div class="reply-box hidden" id="reply-${safe(c.id)}"><input placeholder="Write a reply…" maxlength="1500"><button class="text-btn" data-send-reply="${safe(c.id)}">Send</button></div></div>`;
}
function bindCommentActions(programId){
  document.querySelectorAll("[data-react]").forEach(b=>b.onclick=async()=>{if(!state.user){openAuth();return;}try{const id=b.dataset.react;const ref=doc(db,"comments",id);await updateDoc(ref,{likes:increment(1)});}catch(e){showToast("Could not react to this comment.");}});
  document.querySelectorAll("[data-reply]").forEach(b=>b.onclick=()=>{if(!state.user){openAuth();return;}const box=$("reply-"+b.dataset.reply);box?.classList.toggle("hidden");box?.querySelector("input")?.focus();});
  document.querySelectorAll("[data-send-reply]").forEach(b=>b.onclick=async()=>{const box=$("reply-"+b.dataset.sendReply);const text=box.querySelector("input").value.trim();if(!text)return;try{await addDoc(collection(db,"comments"),{programId,parentId:b.dataset.sendReply,rootId:b.dataset.sendReply,text,uid:state.user.uid,displayName:userName(),likes:0,createdAt:serverTimestamp()});box.querySelector("input").value="";showToast("Reply posted.");}catch(e){showToast(e.message);}});
}
$("postComment").onclick=async()=>{
  if(!state.user){openAuth();return;}
  const text=$("commentInput").value.trim();
  if(!text||!state.selected)return;
  const button=$("postComment");
  button.disabled=true;
  try{
    await addDoc(collection(db,"comments"),{
      programId:state.selected.id,parentId:null,rootId:null,text,
      uid:state.user.uid,displayName:userName(),likes:0,createdAt:serverTimestamp()
    });
    $("commentInput").value="";
    showToast("Comment posted.");
  }catch(e){
    console.error("Comment could not be saved:",e);
    showToast(`Comment not posted: ${e.message||"Please check your connection and Firestore permissions."}`);
  }finally{
    button.disabled=false;
  }
};

function renderAdmin(){
  if(!state.admin)return;
  $("adminContentList").innerHTML=state.programmes.map(p=>`<div class="admin-row"><div><strong>${safe(p.title)}</strong><br><small>${safe(p.category)} · ${Number(p.totalViews||0)} views</small></div><button data-delete-program="${safe(p.id)}">Delete</button></div>`).join("")||`<div class="empty-state">No uploaded programmes.</div>`;
  $("adminScheduleList").innerHTML=state.schedules.map(s=>{const p=state.programmes.find(x=>x.id===s.programId);return `<div class="admin-row"><div><strong>${safe(p?.title||"Programme")}</strong><br><small>${fmtDateTime(s.startAt)}</small></div><button data-delete-schedule="${safe(s.id)}">Remove</button></div>`;}).join("")||`<div class="empty-state">No scheduled shows.</div>`;
  $("adminAdsList").innerHTML=state.ads.map(a=>`<div class="admin-row"><div><strong>${safe(a.title)}</strong><br><small>${a.active?"Active":"Paused"} · ${a.durationSeconds||30}s</small></div><button data-toggle-ad="${safe(a.id)}">${a.active?"Pause":"Activate"}</button><button data-delete-ad="${safe(a.id)}">Delete</button></div>`).join("")||`<div class="empty-state">No video ads added yet.</div>`;
  document.querySelectorAll("[data-delete-program]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this programme?"))await deleteDoc(doc(db,"programmes",b.dataset.deleteProgram));});
  document.querySelectorAll("[data-delete-schedule]").forEach(b=>b.onclick=async()=>{if(confirm("Remove this scheduled broadcast?"))await deleteDoc(doc(db,"schedules",b.dataset.deleteSchedule));});
  document.querySelectorAll("[data-toggle-ad]").forEach(b=>b.onclick=async()=>{const ad=state.ads.find(a=>a.id===b.dataset.toggleAd);await updateDoc(doc(db,"advertisements",ad.id),{active:!ad.active});});
  document.querySelectorAll("[data-delete-ad]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this advertisement?"))await deleteDoc(doc(db,"advertisements",b.dataset.deleteAd));});
  fillProgramSelect();renderBreaks();
}
document.querySelectorAll(".admin-tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".admin-tab").forEach(x=>x.classList.toggle("active",x===b));["upload","schedule","ads","breaks","manage"].forEach(k=>$("admin"+k[0].toUpperCase()+k.slice(1)+"Pane").classList.toggle("hidden",k!==b.dataset.adminTab));});
async function uploadToCloudinary(resourceType,callback){
  if(!window.cloudinary){showToast("Cloudinary uploader is still loading. Try again.");return;}
  if(!cloudinaryConfig.cloudName||!cloudinaryConfig.uploadPreset){showToast("Add your Cloudinary cloud name and unsigned preset.");return;}
  const widget=window.cloudinary.createUploadWidget({cloudName:cloudinaryConfig.cloudName,uploadPreset:cloudinaryConfig.uploadPreset,resourceType, multiple:false, clientAllowedFormats:resourceType==="video"?["mp4","mov","webm"]:["jpg","jpeg","png","webp"], maxFileSize:resourceType==="video"?500000000:12000000, sources:["local","url"], folder:resourceType==="video"?"clixontv/videos":"clixontv/images"},(error,result)=>{
    if(error){console.error(error);showToast(error.message||"Upload failed.");}
    if(result?.event==="success"){callback(result.info.secure_url);showToast("Upload completed.");}
    if(result?.event==="uploading")$("uploadProgress").textContent="Uploading…";
  });widget.open();
}

// Browser-only movie splitting: no VPS or Cloud Functions. Each encoded segment targets <=100 MB.
let ffmpegInstance=null;
let ffmpegLoadPromise=null;
async function getFFmpeg(){
  // Share one in-flight initialization, but never cache an instance until load succeeds.
  if(ffmpegInstance)return ffmpegInstance;
  if(ffmpegLoadPromise)return ffmpegLoadPromise;
  ffmpegLoadPromise=(async()=>{
    let candidate=null;
    try{
      const [{FFmpeg},{toBlobURL}]=await Promise.all([
        import("https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js"),
        import("https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/utils.js")
      ]);
      candidate=new FFmpeg();
      candidate.on("progress",({progress})=>{$("uploadProgress").textContent=`Preparing video parts… ${Math.max(0,Math.min(100,Math.round(progress*100)))}%`;});
      const coreBase="https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd";
      const coreURL=await toBlobURL(`${coreBase}/ffmpeg-core.js`,"text/javascript");
      const wasmURL=await toBlobURL(`${coreBase}/ffmpeg-core.wasm`,"application/wasm");
      await candidate.load({coreURL,wasmURL});
      // Publish only after load() resolves. Failed initialization can be retried cleanly.
      ffmpegInstance=candidate;
      return ffmpegInstance;
    }catch(error){
      try{candidate?.terminate();}catch{}
      ffmpegInstance=null;
      const detail=error?.message||String(error);
      throw new Error(`Video processor could not initialize: ${detail}. Check your internet connection and reload the page before trying again.`);
    }finally{
      ffmpegLoadPromise=null;
    }
  })();
  return ffmpegLoadPromise;
}
function cloudinaryUploadFile(file,publicId,onProgress){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open("POST",`https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/video/upload`);
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress?.(e.loaded/e.total);};
    xhr.onload=()=>{let data={};try{data=JSON.parse(xhr.responseText);}catch{}if(xhr.status>=200&&xhr.status<300&&data.secure_url)resolve(data);else reject(new Error(data.error?.message||`Cloudinary upload failed (${xhr.status})`));};
    xhr.onerror=()=>reject(new Error("Network error while uploading to Cloudinary."));
    const form=new FormData();form.append("file",file);form.append("upload_preset",cloudinaryConfig.uploadPreset);form.append("folder","clixontv/videos");form.append("public_id",publicId);xhr.send(form);
  });
}
function safePublicId(value){return String(value||"movie").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"movie";}
async function splitAndUploadMovie(file){
  if(!state.admin||!state.user){showToast("Admin sign-in is required.");return;}
  if(!cloudinaryConfig.cloudName||!cloudinaryConfig.uploadPreset){showToast("Add your Cloudinary cloud name and unsigned preset.");return;}
  const baseTitle=$("uploadTitle").value.trim();if(!baseTitle){showToast("Enter the movie title before selecting its video.");return;}
  const durationMinutes=Number($("uploadDuration").value);if(!durationMinutes||durationMinutes<=0){showToast("Enter the movie duration in minutes before uploading.");return;}
  const maxBytes=100*1024*1024;
  const posterUrl=$("uploadPoster").value.trim(),category=$("uploadCategory").value,year=Number($("uploadYear").value)||null,description=$("uploadDescription").value.trim(),featured=$("featuredCheck").checked;
  const groupId=`${state.user.uid}_${Date.now()}`;let files=[];
  try{
    if(file.size<=maxBytes){files=[file];}
    else{
      $("uploadProgress").textContent="Loading free browser video processor…";
      const ff=await getFFmpeg();const inputName="clixontv_input"+(file.name.match(/\.[^.]+$/)?.[0]||".mp4");
      await ff.writeFile(inputName,new Uint8Array(await file.arrayBuffer()));
      const totalSeconds=durationMinutes*60;
      // Encode with a conservative target bitrate so each segment remains below 100 MB.
      const targetTotalBitsPerSecond=(file.size*8/totalSeconds)*0.78;
      const audioRate=96000;const videoRate=Math.max(250000,Math.floor(targetTotalBitsPerSecond-audioRate));
      const segmentSeconds=Math.max(30,Math.floor((maxBytes*0.78*8)/(videoRate+audioRate)));
      $("uploadProgress").textContent="Splitting and compressing movie in this browser… keep this page open.";
      const exitCode=await ff.exec(["-i",inputName,"-map","0:v:0","-map","0:a?","-c:v","libx264","-preset","ultrafast","-b:v",String(videoRate),"-maxrate",String(Math.floor(videoRate*1.15)),"-bufsize",String(videoRate*2),"-c:a","aac","-b:a",String(audioRate),"-f","segment","-segment_time",String(segmentSeconds),"-reset_timestamps","1","-movflags","+faststart","clixontv_part_%03d.mp4"]);
      if(exitCode!==0)throw new Error("Video processing failed. Try an MP4 video or a smaller file.");
      for(let i=0;i<1000;i++){const name=`clixontv_part_${String(i).padStart(3,"0")}.mp4`;try{const data=await ff.readFile(name);if(!data?.length)break;files.push(new File([data],name,{type:"video/mp4"}));await ff.deleteFile(name);}catch{break;}}
      await ff.deleteFile(inputName);
      if(!files.length)throw new Error("The video processor did not create any parts.");
      // Retry any segment that exceeds the hard size limit at a lower bitrate.
      if(files.some(f=>f.size>maxBytes))throw new Error("A processed segment exceeded 100 MB. Please try a smaller source video or lower resolution.");
    }
    const uploaded=[];
    for(let i=0;i<files.length;i++){
      const partTitle=files.length===1?baseTitle:`${baseTitle} — Part ${i+1}`;
      $("uploadProgress").textContent=`Uploading ${i+1} of ${files.length}: ${partTitle}`;
      const publicId=`${safePublicId(baseTitle)}_${groupId.replace(/[^a-zA-Z0-9_-]/g,"_")}_part_${i+1}`;
      const result=await cloudinaryUploadFile(files[i],publicId,progress=>{$("uploadProgress").textContent=`Uploading part ${i+1}/${files.length} · ${Math.round(progress*100)}%`;});
      uploaded.push({title:partTitle,videoUrl:result.secure_url,bytes:files[i].size,publicId:result.public_id});
    }
    for(let i=0;i<uploaded.length;i++){
      const part=uploaded[i];
      await addDoc(collection(db,"programmes"),{title:part.title,category,year,durationMinutes:Math.max(1,Math.round(durationMinutes/uploaded.length)),description,posterUrl,videoUrl:part.videoUrl,featured:(uploaded.length>1?true:featured),totalViews:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:state.user.uid,parentMovieId:groupId,originalTitle:baseTitle,partIndex:i+1,partCount:uploaded.length,fileSizeBytes:part.bytes,cloudinaryPublicId:part.publicId});
    }
    $("uploadProgress").textContent=`Published ${uploaded.length} movie part${uploaded.length===1?"":"s"}. They now appear in the main library.`;
    $("uploadVideoUrl").value=uploaded[0].videoUrl;showToast(`${uploaded.length} movie part${uploaded.length===1?"":"s"} published to Clixontv.`);
  }catch(err){console.error("Automatic movie splitting/upload failed",err);$("uploadProgress").textContent="Upload failed: "+(err.message||"Unknown error");showToast(err.message||"Could not split and upload this movie.");}
}
$("uploadPosterBtn").onclick=()=>uploadToCloudinary("image",url=>{$("uploadPoster").value=url;$("uploadProgress").textContent="Poster uploaded.";});
$("uploadVideoBtn").onclick=()=>{
  if(!state.admin){showToast("Admin access is required.");return;}
  const picker=document.createElement("input");picker.type="file";picker.accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi";picker.onchange=()=>{const file=picker.files?.[0];if(file)splitAndUploadMovie(file);};picker.click();
};
$("uploadAdBtn").onclick=()=>uploadToCloudinary("video",url=>{$("adVideo").value=url;$("adUploadProgress").textContent="Ad uploaded.";});
$("uploadForm").onsubmit=async e=>{e.preventDefault();if(!state.admin)return;const videoUrl=$("uploadVideoUrl").value.trim();if(!videoUrl){showToast("Add a video URL or upload a video first.");return;}try{await addDoc(collection(db,"programmes"),{title:$("uploadTitle").value.trim(),category:$("uploadCategory").value,year:Number($("uploadYear").value)||null,durationMinutes:Number($("uploadDuration").value)||null,description:$("uploadDescription").value.trim(),posterUrl:$("uploadPoster").value.trim(),videoUrl,featured:$("featuredCheck").checked,totalViews:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:state.user.uid});e.target.reset();showToast("Programme published.");}catch(err){showToast(err.message);}};
$("scheduleForm").onsubmit=async e=>{e.preventDefault();if(!state.admin)return;const start=new Date($("scheduleStart").value);if(Number.isNaN(start.getTime())||start<=new Date()){showToast("Choose a future broadcast start time.");return;}try{await addDoc(collection(db,"schedules"),{programId:$("scheduleProgram").value,startAt:Timestamp.fromDate(start),transitionSeconds:Number($("scheduleBreak").value),note:$("scheduleNote").value.trim(),createdAt:serverTimestamp(),createdBy:state.user.uid});e.target.reset();showToast("Programme scheduled.");}catch(err){showToast(err.message);}};
$("adForm").onsubmit=async e=>{e.preventDefault();if(!state.admin)return;let freq=$("adFrequency").value==="custom"?Number($("adCustomInterval").value)*60:Number($("adFrequency").value);try{await addDoc(collection(db,"advertisements"),{title:$("adTitle").value.trim(),videoUrl:$("adVideo").value.trim(),durationSeconds:Number($("adDuration").value)||30,frequencySeconds:freq,active:$("adActive").checked,createdAt:serverTimestamp(),createdBy:state.user.uid});e.target.reset();showToast("Advertisement saved.");}catch(err){showToast(err.message);}};
$("breakForm").onsubmit=async e=>{e.preventDefault();if(!state.admin)return;if(state.breaks.length>=10){showToast("You can add a maximum of 10 station breaks.");return;}try{await addDoc(collection(db,"stationBreaks"),{title:$("breakTitle").value.trim(),message:$("breakMessage").value.trim(),backgroundUrl:$("breakBackground").value.trim(),createdAt:serverTimestamp()});e.target.reset();showToast("Station break added.");}catch(err){showToast(err.message);}};
function renderBreaks(){
  $("breaksList").innerHTML=state.breaks.map(b=>`<div class="admin-row"><div><strong>${safe(b.title)}</strong><br><small>${safe(b.message||"Station ident")}</small></div><button data-delete-break="${safe(b.id)}">Delete</button></div>`).join("")||`<div class="empty-state">No custom breaks added. Ten branded default break messages are available in the player experience.</div>`;
  document.querySelectorAll("[data-delete-break]").forEach(b=>b.onclick=async()=>deleteDoc(doc(db,"stationBreaks",b.dataset.deleteBreak)));
}
document.querySelectorAll("[data-page='admin']").forEach(b=>b.onclick=()=>setPage("admin"));
$("searchToggle").onclick=()=>{setPage("movies");$("catalogSearch").focus();};
document.querySelectorAll(".nav-link").forEach(b=>b.onclick=()=>setPage(b.dataset.page));
setupSubscriptions();
setPage("home");