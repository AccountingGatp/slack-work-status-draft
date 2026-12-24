let access = "";
const $ = id => document.getElementById(id);
const show = (message,kind="") => { $("notice").textContent=message; $("notice").className="notice "+kind; };
async function call(url,method="GET",body) {
 const response=await fetch(url,{method,headers:{Authorization:"Bearer "+access,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});
 const data=await response.json().catch(()=>({error:"Unexpected server response"}));
 if(!response.ok) throw Error(data.error||"Request failed");
 return data;
}
async function refresh() {
 try {
  const status=await call("/api/status");
  $("slack").textContent=status.slack?"Connected":"Needs setup";
  $("gmail").textContent=status.gmail?"Connected":"Needs setup";
  $("ai").textContent=status.ai?"Ready":"Needs setup";
  $("autosend").textContent=status.schedule.enabled?"On":"Off";
  const s=status.schedule;
  $("schedule").textContent=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][s.day]+" at "+String(s.hour).padStart(2,"0")+":"+String(s.minute).padStart(2,"0")+" ("+s.timezone+")";
  $("recipient").textContent=s.recipient||"Not configured";
 }catch(e){show(e.message,"error")}
}
$("loginform").addEventListener("submit",async event=>{
 event.preventDefault();const password=$("password").value;
 try {
  const response=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
  const data=await response.json();if(!response.ok)throw Error(data.error||"Login failed");
  access=password;$("password").value="";$("gate").hidden=true;$("workspace").hidden=false;await refresh();
 }catch(e){$("loginerror").textContent=e.message}
});
$("generate").addEventListener("click",async()=>{
 const b=$("generate");b.disabled=true;show("Reading Slack and preparing your email...");
 try {
  const d=await call("/api/preview","POST");
  $("subject").value=d.subject;$("body").value=d.body;
  $("save").disabled=false;$("copy").disabled=false;
  show("Preview ready for "+d.period+" from "+d.count+" Slack messages. Review before saving.","success");
 }catch(e){show(e.message,"error")}finally{b.disabled=false}
});
$("save").addEventListener("click",async()=>{
 const button=$("save");button.disabled=true;
 try {
  const data=await call("/api/draft","POST",{subject:$("subject").value,body:$("body").value});
  show("Your edited email is saved in Gmail Drafts. Draft ID: "+data.draftId,"success");
 }catch(e){show(e.message,"error")}finally{button.disabled=false}
});
$("copy").addEventListener("click",async()=>{
 try{await navigator.clipboard.writeText($("subject").value+"\n\n"+$("body").value);show("Copied to clipboard.","success")}catch(e){show(e.message,"error")}
});
$("connect").addEventListener("click",async()=>{
 try {const d=await call("/api/auth/google");if(!d.url?.startsWith("https://accounts.google.com/"))throw Error("Invalid Google authorization URL");window.location.assign(d.url)}
 catch(e){show(e.message,"error")}
});
$("refresh").addEventListener("click",refresh);
