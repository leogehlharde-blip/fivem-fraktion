const $ = s => document.querySelector(s);
const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function loadSite(){
 const c=await fetch("/api/content").then(r=>r.json());
 document.documentElement.style.setProperty("--gold", c.accent || "#c7a45b");
 document.title=`${c.factionName || "Fraktion"} | FiveM Roleplay`;
 $("#brandName").textContent=$("#heroName").textContent=$("#footerName").textContent=c.factionName||"DEINE FRAKTION";
 $("#tagline").textContent=c.tagline||"";$("#description").textContent=c.description||"";
 $("#aboutText").textContent=c.about||"";$("#historyText").textContent=c.history||"";
 $("#rankList").innerHTML=(c.ranks||[]).map((x,i)=>`<article class="card"><span class="number">RANG 0${i+1}</span><h3>${safe(x.name)}</h3><p>${safe(x.description)}</p></article>`).join("");
 $("#memberList").innerHTML=(c.members||[]).map(x=>`<article class="card">${x.image?`<img class="member-img" src="${safe(x.image)}" alt="">`:""}<span class="number">${safe(x.rank)}</span><h3>${safe(x.name)}</h3><p>${safe(x.description)}</p></article>`).join("");
 $("#newsList").innerHTML=(c.news||[]).map(x=>`<article class="news-item"><small>${safe(x.date)}</small><h3>${safe(x.title)}</h3><p>${safe(x.text)}</p></article>`).join("");
 $("#rulesList").innerHTML=(c.rules||[]).map(x=>`<li>${safe(x)}</li>`).join("");
}
$("#applicationForm").addEventListener("submit",async e=>{
 e.preventDefault();const msg=$("#formMessage");msg.textContent="Wird gesendet…";
 const body=Object.fromEntries(new FormData(e.currentTarget));
 const r=await fetch("/api/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await r.json();msg.textContent=r.ok?"Deine Bewerbung wurde übermittelt. Vielen Dank!":(data.error||"Fehler beim Senden.");
 if(r.ok)e.currentTarget.reset();
});
loadSite().catch(()=>{$("#heroName").textContent="Webseite konnte nicht geladen werden";});
