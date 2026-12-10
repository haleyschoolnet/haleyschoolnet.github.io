// Haley School: game list + search. Search matches title, trend and keywords.
(async()=>{
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
let games=[];
try{games=await (await fetch("/data/games.json")).json()}catch(e){}
const card=g=>g.cover?`<a class="card" href="${esc(g.url)}" style="text-decoration:none">
 <div class="thumb has-cover" style="background:${esc(g.bg)}"><img class="cover" src="${esc(g.cover)}" alt="" loading="lazy"></div>
 <div class="body"><h3 class="ctitle">${esc(g.title)}</h3><span class="trend">🔥 ${esc(g.trend)}</span><p>${esc(g.desc)}</p><span class="pill">▶ Play</span></div></a>`
:`<a class="card" href="${esc(g.url)}" style="text-decoration:none">
 <div class="thumb" style="background:${esc(g.bg)}"><span class="t">${esc(g.title)}</span><img src="${esc(g.img)}" alt="" loading="lazy"><span class="stamp live">Play now</span></div>
 <div class="body"><span class="trend">🔥 ${esc(g.trend)}</span><p>${esc(g.desc)}</p></div></a>`;
const score=(g,q)=>{
 if(!q)return 1;
 const hay=norm([g.title,g.trend,g.desc,g.cat,...(g.keywords||[])].join(" | "));
 const words=q.split(" ");
 if(hay.includes(q))return 3;
 return words.every(w=>hay.includes(w))?2:words.some(w=>w.length>2&&hay.includes(w))?1:0;
};
const find=raw=>{const q=norm(raw);return games.map(g=>[score(g,q),g]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]).map(x=>x[1])};
window.HS={games,find,card,esc};

// header search: on the homepage show results in place, elsewhere go to /?q=
const form=document.getElementById("searchForm"),input=document.getElementById("q");
const res=document.getElementById("results");
const show=raw=>{
 if(!res)return;
 const q=raw.trim();
 if(!q){res.classList.remove("on");return}
 const list=find(q);
 res.classList.add("on");
 res.querySelector("h2").textContent=list.length?`Results for “${q}”`:`No game for “${q}” yet`;
 res.querySelector(".grid").innerHTML=list.length?list.map(card).join(""):`<p class="empty">Haley is probably napping. Try “warriors fail” or “basketball”.</p>`;
};
if(form){
 form.addEventListener("submit",e=>{
  if(!res)return;
  e.preventDefault();
  const q=input.value;
  history.replaceState(null,"",q.trim()?"/?q="+encodeURIComponent(q.trim()):"/");
  show(q);scrollTo({top:0,behavior:"smooth"});
 });
 if(res)input.addEventListener("input",()=>show(input.value));
}
const start=new URLSearchParams(location.search).get("q");
if(start&&input){input.value=start;show(start)}

// homepage grid with category chips
const grid=document.getElementById("grid"),chips=document.getElementById("chips");
if(grid){
 const cats=["All",...new Set(games.map(g=>g.cat))];let cur="All";
 const draw=()=>{
  if(chips)chips.innerHTML=cats.length>2?cats.map(c=>`<button class="chip" aria-pressed="${c===cur}" data-c="${esc(c)}">${esc(c)}</button>`).join(""):"";
  const list=games.filter(g=>cur==="All"||g.cat===cur).sort((a,b)=>b.added.localeCompare(a.added));
  grid.innerHTML=list.map(card).join("")+`<div class="card" style="box-shadow:none;border-style:dashed"><div class="thumb" style="background:linear-gradient(#ffc93c,#f2a019)"><span class="t">Next trend game</span><img src="/assets/img/haley-annoyed.svg" alt="" loading="lazy"><span class="stamp">Coming soon</span></div><div class="body"><span class="trend">📰 Whatever America googles next</span><p>New silly game every time the news goes wild.</p></div></div>`;
 };
 chips&&chips.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(b){cur=b.dataset.c;draw()}});
 draw();
}
})();
