"use strict";
const $=id=>document.getElementById(id);
const val=id=>$(id).value.trim();
const read=ids=>Object.fromEntries(ids.split(" ").map(id=>[id,val(id)]));
let password,settings,busy=false;
function notice(message=""){ $("status").textContent=message; $("status").hidden=!message; }
async function api(action,data={}){
 const res=await fetch("/api/guided/"+action,{method:"POST",headers:{Authorization:"Bearer "+password,"Content-Type":"application/json"},body:JSON.stringify(data)});
 const result=await res.json(); if(!res.ok)throw Error(result.error||"Request failed."); return result;
}
async function run(fn){if(busy)return;busy=true;for(const id of ["fetch","generate","save"])$(id).disabled=true;notice("Working…");try{await fn();}catch(e){notice(e.message);}finally{busy=false;for(const id of ["fetch","generate","save"])$(id).disabled=false;}}
function fields(){return {...read("client greeting from till channel since"),zone:settings.zone};}
function localPreview(){
 const f=fields();const sections=[["Completed Tasks",val("completed")],["Pending Tasks",val("pending")],["Additional Tasks",val("additional")]];
 $("subject").value=[f.client,"Work Status Update",f.from&&f.till?f.from+" to "+f.till:""].filter(Boolean).join(" – ");
 $("body").value=["Hi "+(f.greeting||"there")+",","Hope you are doing well.",...sections.filter(x=>x[1]).map(x=>x.join("\n")),"Thank you,\nGATP Team"].join("\n\n");
}
$("login").onsubmit=e=>{e.preventDefault();run(async()=>{
 password=$("password").value;settings=await api("setup");$("password").value="";
 for(const id of ["channel","to","cc","bcc"])$(id).value=settings[id]||"";
 $("zone").textContent=settings.zone;
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:settings.zone}).format(new Date());
 const day=new Date(today);const shift=n=>new Date(+day-(day.getUTCDay()+n)*86400000).toISOString().slice(0,10);
 $("from").value=shift(7);$("till").value=shift(1);$("since").value=shift(37);
 $("login").hidden=true;$("workspace").hidden=false;localPreview();notice();
});};
$("fetch").onclick=()=>run(async()=>{
 const result=await api("extract",fields());
 const groups={completed:[],pending:[],additional:[]};
 for(const item of result.items||[]){const key=item.kind==="Pending"?"pending":item.kind==="Completed"||item.kind==="Account"?"completed":"additional";groups[key].push(item.detail+(item.through?" — updated through "+item.through:""));}
 for(const key of Object.keys(groups)){const existing=$(key).value.trim();const lines=groups[key].filter(line=>!existing.split("\n").includes(line));$(key).value=[existing,...lines].filter(Boolean).join("\n");}
 $("messages").textContent=[...(result.items||[]).filter(x=>x.question).map(x=>x.detail+": "+x.question),...(result.rows||[]).map(x=>x.date+" · "+x.text)].join("\n\n");
 $("evidence").hidden=!$("messages").textContent;$("freshness").textContent="Updates changed — preview again";notice("Slack updates added. Edit or remove any text.");
});
for(const id of ["client","greeting","from","till","completed","pending","additional"])$(id).oninput=()=>{$("freshness").textContent="Updates changed — preview again";};
$("generate").onclick=()=>run(async()=>{
 const updates=[["Completed","completed"],["Pending","pending"],["Additional","additional"]].filter(x=>val(x[1])).map(x=>({kind:x[0],detail:val(x[1]),through:""}));
 try{const draft=await api("preview",{...fields(),updates,reports:[],tone:"Professional and friendly",notes:""});$("subject").value=draft.subject;$("body").value=draft.body;notice();}
 catch(e){localPreview();notice("Basic preview shown. AI formatting unavailable: "+e.message);}
 $("freshness").textContent="Editable draft";
});
$("save").onclick=()=>run(async()=>{const draft=read("to cc bcc subject body");await api("draft",draft);notice("Saved to Gmail Drafts. No email was sent.");});
