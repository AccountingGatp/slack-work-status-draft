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
 $("service-error").hidden=true;
 try {
  const status=await call("/api/status");
  $("slack").textContent=status.slack?"Connected":"Needs setup";
  $("gmail").textContent=status.gmail?"Connected":"Needs setup";
  $("ai").textContent=status.ai?"Ready":"Needs setup";
  $("autosend").textContent=status.schedule.enabled?"On":"Off";
  const s=status.schedule;
  setReportDates(s.timezone);
  $("schedule").textContent=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][s.day]+" at "+String(s.hour).padStart(2,"0")+":"+String(s.minute).padStart(2,"0")+" ("+s.timezone+")";
  $("recipient").textContent=s.recipient||"Not configured";
  await loadSettings();await loadHistory();
 }catch(e){$("service-error").textContent=e.message;$("service-error").hidden=false}
}
$("loginform").addEventListener("submit",async event=>{
 event.preventDefault();const password=$("password").value;
 try {
  const response=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
  const data=await response.json();if(!response.ok)throw Error(data.error||"Login failed");
  access=password;$("password").value="";$("gate").hidden=true;$("workspace").hidden=false;displayPage();await refresh();
 }catch(e){$("loginerror").textContent=e.message}
});
function setReportDates(timeZone) {
 const today = new Intl.DateTimeFormat("sv-SE",{timeZone}).format(new Date());
 $("report-zone").textContent=timeZone;
 $("from").max=$("till").max=today;
 if (!$("from").value && !$("till").value) {
   const date = new Date(today);
   const sunday = date.getTime() - date.getUTCDay()*86400000;
   $("from").value=new Date(sunday-7*86400000).toISOString().slice(0,10);
   $("till").value=new Date(sunday-86400000).toISOString().slice(0,10);
 }
}
$("generate").addEventListener("click",async()=>{
 if (!$("from").reportValidity() || !$("till").reportValidity()) return;
 const from=$("from").value, till=$("till").value;
 if (from>till) return show("Till must be on or after From.","error");
 const b=$("generate");b.disabled=true;show("Reading Slack and preparing your email...");
 try {
  const d=await call("/api/preview","POST",{from,till});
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
 catch(e){$("service-error").textContent=e.message;$("service-error").hidden=false}
});
$("refresh").addEventListener("click",refresh);

const settingNotice=(msg,error=false)=>{const el=$("settings-notice");el.textContent=msg;el.className="notice "+(error?"error":"success");};
const actionNotice=(msg,error=false)=>{const el=$("action-notice");el.textContent=msg;el.className="notice "+(error?"error":"success");};
for(let h=1;h<=12;h++){const option=document.createElement("option");option.value=String(h);option.textContent=String(h).padStart(2,"0");$("setting-hour").appendChild(option);}
for(let m=0;m<60;m++){const option=document.createElement("option");option.value=String(m);option.textContent=String(m).padStart(2,"0");$("setting-minute").appendChild(option);}
function populateSettings(s,nextRun){
 $("setting-enabled").checked=s.enabled;
 $("setting-day").value=String(s.day);
 $("setting-hour").value=String(s.hour%12||12);
 $("setting-minute").value=String(s.minute);
 $("setting-ampm").value=s.hour>=12?"PM":"AM";
 const timezone=$("setting-timezone");
 if(![...timezone.options].some(o=>o.value===s.timezone)){const o=document.createElement("option");o.value=s.timezone;o.textContent=s.timezone;timezone.appendChild(o);}
 timezone.value=s.timezone;
 setReportDates(s.timezone);
 const radio=document.querySelector('input[name="setting-mode"][value="'+s.mode+'"]');if(radio)radio.checked=true;
 $("setting-recipient").value=s.recipient||"";$("setting-cc").value=s.cc||"";$("setting-bcc").value=s.bcc||"";
 $("setting-channel").value=s.slackChannel||"";$("setting-prefix").value=s.subjectPrefix||"";
 $("setting-instructions").value=s.aiInstructions||"";
 $("next-run").textContent=s.enabled?(nextRun?"Next run: "+new Date(nextRun).toLocaleString("en-US",{timeZone:s.timezone,dateStyle:"full",timeStyle:"short"})+" ("+s.timezone+")":"Next run unavailable"):"Automatic email is paused.";
}
function readSettings(){
 let hour=Number($("setting-hour").value)%12;if($("setting-ampm").value==="PM")hour+=12;
 return {enabled:$("setting-enabled").checked,day:Number($("setting-day").value),hour,minute:Number($("setting-minute").value),
 timezone:$("setting-timezone").value,mode:document.querySelector('input[name="setting-mode"]:checked').value,
 recipient:$("setting-recipient").value.trim(),cc:$("setting-cc").value.trim(),bcc:$("setting-bcc").value.trim(),
 slackChannel:$("setting-channel").value.trim(),subjectPrefix:$("setting-prefix").value.trim(),aiInstructions:$("setting-instructions").value.trim()};
}
async function loadSettings(){
 try {const d=await call("/api/automation/settings");populateSettings(d.settings,d.nextRun);settingNotice("Saved settings loaded.");}
 catch(e){settingNotice(e.message,true)}
}
async function loadHistory(){
 try{
  const data=await call("/api/automation/history"),target=$("history-body");target.replaceChildren();
  if(!data.history.length){const row=document.createElement("tr"),cell=document.createElement("td");cell.colSpan=5;cell.textContent="No activity yet.";row.appendChild(cell);target.appendChild(row);return;}
  for(const item of data.history){
   const row=document.createElement("tr");
   for(const v of [new Date(item.created_at).toLocaleString(),item.source,item.mode,item.status,item.recipient]){
    const cell=document.createElement("td");cell.textContent=v||"—";row.appendChild(cell);
   }
   if(item.error)row.title=item.error;
   target.appendChild(row);
  }
 }catch(e){actionNotice("History: "+e.message,true)}
}
$("settings-form").addEventListener("submit",async event=>{
 event.preventDefault();const btn=$("settings-save");btn.disabled=true;
 try{
  const current=readSettings();
  if(current.enabled&&current.mode==="send"&&!confirm("Enable unattended DIRECT EMAIL delivery on the selected day and time?"))return;
  const d=await call("/api/automation/settings","PUT",current);populateSettings(d.settings,d.nextRun);
  settingNotice("Settings saved to Neon. No redeployment required.");await refreshStatusLight();
 }catch(e){settingNotice(e.message,true)}finally{btn.disabled=false;}
});
async function refreshStatusLight(){
 try{const s=(await call("/api/status")).schedule;$("autosend").textContent=s.enabled?(s.mode==="send"?"Direct send":"Draft only"):"Off";$("recipient").textContent=s.recipient||"Not configured";
 $("schedule").textContent=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][s.day]+" "+String(s.hour).padStart(2,"0")+":"+String(s.minute).padStart(2,"0")+" ("+s.timezone+")";
 }catch(e){actionNotice(e.message,true);}
}
$("settings-reload").addEventListener("click",loadSettings);
$("history-refresh").addEventListener("click",loadHistory);
$("run-now").addEventListener("click",async()=>{
 const btn=$("run-now");btn.disabled=true;
 try{
  const s=(await call("/api/automation/settings")).settings;
  const prompt=s.mode==="send"?"Send a REAL email now to "+s.recipient+"?":"Create a Gmail draft now for "+s.recipient+"?";
  if(!confirm(prompt))return;
  const d=await call("/api/automation/run","POST",{confirmation:s.mode==="send"?"SEND":"DRAFT"});
  actionNotice(d.success?"Run completed: "+d.mode+" for "+d.period:(d.skipped||"Run skipped"));await loadHistory();
 }catch(e){actionNotice(e.message,true)}finally{btn.disabled=false;}
});
$("send-test").addEventListener("click",async()=>{
 const to=$("test-recipient").value.trim();if(!to){actionNotice("Enter your own test email.",true);return;}
 if(!confirm("Send a connection test email to "+to+"? This sends a real message but contains no Slack data."))return;
 const btn=$("send-test");btn.disabled=true;
 try{await call("/api/automation/test","POST",{recipient:to,confirmation:"TEST"});actionNotice("Test email sent to "+to+".","success");await loadHistory();}
 catch(e){actionNotice(e.message,true)}finally{btn.disabled=false;}
});

function displayPage() {
  const page = location.hash === "#automation-settings" ? "#automation-settings" : location.hash === "#dashboard" ? "#dashboard" : "#guided";
  $("guided-page").hidden = page !== "#guided";
  $("email-page").hidden = page !== "#dashboard";
  $("automation-page").hidden = page !== "#automation-settings";
  document.querySelector("main.main").classList.toggle("guided-active",page==="#guided");
  for (const link of document.querySelectorAll(".sidebar .nav")) {
    if (link.hash === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = (page === "#guided" ? "Guided Email Report" : page === "#dashboard" ? "Email Dashboard" : "Automation Settings") + " · GATP";
  if (access && page === "#guided" && window.initGuidedReport) window.initGuidedReport();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", displayPage);
displayPage();
