"use strict";
const $ = id => document.getElementById(id);
const value = id => $(id).value.trim();
const read = ids => Object.fromEntries(ids.split(" ").map(id=>[id,value(id)]));
const pageIds = ["details","updates","review","preview","done"];
let password, settings, snapshot, report;
function notice(text="") {
  $("status").hidden=!text;
  $("status").textContent=text;
}
function page(id) {
  notice();
  pageIds.forEach(name=>$(name).hidden=name!==id);
  document.querySelectorAll("nav span").forEach((el,i)=>el.toggleAttribute("aria-current",pageIds[i]===id));
  for (const [box,button] of [["verified","generate"],["approved","save"]]) {
    $(box).checked=false;
    $(button).disabled=true;
  }
  window.scrollTo(0,0);
}
async function api(action,body={}) {
  const response=await fetch("/api/guided/"+action,{method:"POST",
    headers:{Authorization:"Bearer "+password,"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok) throw Error(data.error || "Request failed.");
  return data;
}
function submit(id,handler) {
  $(id).onsubmit=async event=>{
    event.preventDefault();
    if($(id).inert) return;
    $(id).inert=true;
    notice("Working…");
    try { await handler(); }
    catch(error){ notice(error.message); }
    finally { $(id).inert=false; }
  };
}
document.querySelectorAll("[data-back]").forEach(el=>el.onclick=()=>page(el.dataset.back));
$("verified").onchange=()=>$("generate").disabled=!$("verified").checked;
$("approved").onchange=()=>$("save").disabled=!$("approved").checked;
$("preview").oninput=e=>{
  if(e.target.id!=="approved") {
    $("approved").checked=false;
    $("save").disabled=true;
  }
};
submit("login",async()=>{
  password=$("password").value;
  settings=await api("setup");
  $("password").value="";
  $("login").hidden=true;
  $("workspace").hidden=false;
  for(const key of ["channel","to","cc","bcc"]) $(key).value=settings[key]||"";
  $("zone").textContent=settings.zone;
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:settings.zone}).format(new Date());
  const day=new Date(today);
  const shift=n=>new Date(+day-(day.getUTCDay()+n)*86400000).toISOString().slice(0,10);
  $("from").max=$("till").max=today;
  $("from").value=shift(7);
  $("till").value=shift(1);
  $("since").value=shift(37);
  page("details");
});
function details(){return {...read("client greeting mode channel from till"),zone:settings.zone,
  since:value("mode")==="manual"?"":value("since")};}
$("details").oninput=()=>{
  const manual=value("mode")==="manual";
  $("since").disabled=$("slack").hidden=manual;
  $("start").textContent=manual?"Enter updates →":"Fetch Slack updates →";
  $("resume").hidden=snapshot!==JSON.stringify(details());
};
$("resume").onclick=()=>page("updates");
function element(parent,tag,text) {
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}
function item(data={},rows=[]) {
  const card=element($("items"),"article","");
  card.innerHTML=`<label>Activity<select class="kind"><option>Completed</option><option>Account</option><option>Pending</option><option>Exclude</option></select></label>
    <label><span></span><textarea required></textarea></label>
    <label>Updated through<input type="date" required></label>
    <label class="check"><input type="checkbox" required> I resolved the question in the details above.</label>`;
  const kind=card.querySelector("select"), detail=card.querySelector("textarea");
  const [date,resolve]=card.querySelectorAll("input");
  kind.value=data.kind||"Completed";
  detail.value=data.detail||"";
  date.value=data.through||"";
  if(data.question) card.insertBefore(element(card,"p",data.question),detail.parentNode);
  const sources=(data.sources||[]).map(id=>rows[id-1]).filter(Boolean);
  if(sources.length){
    const view=element(card,"details","");
    element(view,"summary","Check Slack evidence");
    for(const row of sources) element(view,"p",source(row));
  }
  kind.onchange=()=>{
    const excluded=kind.value==="Exclude";
    detail.disabled=detail.parentNode.hidden=excluded;
    date.disabled=date.parentNode.hidden=kind.value!=="Account";
    resolve.disabled=resolve.parentNode.hidden=excluded||!data.question;
    resolve.checked=false;
    card.querySelector("span").textContent=kind.value==="Account"?"Account name":
      kind.value==="Pending"?"Owner, vendor, invoice, amount, request and reason (as applicable)":"Work completed, including names and dates";
  };
  detail.oninput=date.oninput=()=>resolve.checked=false;
  kind.onchange();
}
function source(row){
  return (row.parent?"Thread parent · "+row.parent.date+"\n"+row.parent.text+"\nReply · ":"")+
    row.date+" · "+row.author+"\n"+row.text;
}
submit("details",async()=>{
  const fields=details();
  if(!fields.client||!fields.greeting||fields.from>fields.till) throw Error("Check the client, greeting and date order.");
  const manual=fields.mode==="manual";
  if(!manual && fields.since>fields.from) throw Error("Start the thread search on or before the From date.");
  if(snapshot && !confirm("Replace your existing updates and report links?")) return notice();
  notice("Reading Slack messages and threads, then preparing questions…");
  const {rows,items}=manual?{rows:[],items:[]}:await api("extract",fields);
  snapshot=JSON.stringify(fields);
  $("replace").hidden=$("resume").hidden=false;
  $("messages").replaceChildren();
  rows.forEach((r,i)=>element($("messages"),"p",(i+1)+". "+source(r)));
  $("originals").hidden=!rows.length;
  $("counts").textContent=manual?"Add completed work, account dates or pending requests.":
    rows.length+" messages including "+rows.filter(r=>r.parent).length+" replies · "+items.length+" suggested items."+
    (!items.length?" Try another range or enter updates manually.":"");
  $("items").replaceChildren();
  $("reports").replaceChildren();
  $("notes").value="";
  $("add").hidden=fields.mode==="slack";
  items.forEach(data=>item(data,rows));
  if(manual) item();
  page("updates");
});
document.querySelectorAll("[data-kind]").forEach(button=>button.onclick=()=>item({kind:button.dataset.kind}));
$("link").onclick=()=>{
  const row=element($("reports"),"div","");
  row.className="pair";
  row.innerHTML='<label>Report name<input required placeholder="Accounts Receivable"></label><label>HTTPS link<input type="url" required pattern="https://.+" placeholder="https://"></label><button type="button" class="quiet">Remove link</button>';
  row.querySelector("button").onclick=()=>row.remove();
};
submit("updates",()=>{
  const updates=[];
  for(const card of $("items").children){
    const kind=card.querySelector("select").value;
    if(kind==="Exclude") continue;
    const detail=card.querySelector("textarea").value.trim();
    if(!detail || /\b(yesterday|today|tomorrow|last week)\b/i.test(detail)) throw Error("Enter a specific update and replace relative dates with full calendar dates.");
    updates.push({kind,detail,through:kind==="Account"?card.querySelector("input").value:""});
  }
  if(!updates.length) throw Error("Include at least one update before continuing.");
  const reports=Array.from($("reports").children,row=>{
    const [name,url]=row.querySelectorAll("input");
    if(!name.value.trim()) throw Error("Enter a report name.");
    return {name:name.value.trim(),url:url.value.trim()};
  });
  const {client,greeting,from,till,zone}=JSON.parse(snapshot);
  report={client,greeting,from,till,zone,updates,reports,...read("tone notes")};
  $("facts").textContent=[client+" · Hi "+greeting,from+" through "+till+" · "+zone,
    ...updates.map(u=>u.kind+" — "+u.detail+(u.through?" through "+u.through:"")),
    ...reports.map(r=>r.name+" — "+r.url),"Tone · "+report.tone,report.notes].filter(Boolean).join("\n\n");
  page("review");
});
submit("review",async()=>{
  const draft=await api("preview",{...report,verified:$("verified").checked});
  $("subject").value=draft.subject;
  $("body").value=draft.body;
  page("preview");
});
submit("preview",async()=>{
  const draft=read("subject body to cc bcc");
  if(/\b(yesterday|today|tomorrow|last week)\b/i.test(draft.body+" "+draft.subject)) throw Error("Replace relative dates with full calendar dates before saving.");
  await api("draft",{...draft,approved:$("approved").checked});
  page("done");
});
