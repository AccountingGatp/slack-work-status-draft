import test from "node:test";
import assert from "node:assert/strict";
import {collect,guided} from "./api.js";

test("reads paged history and older threads once, respecting both local boundaries",async()=>{
  const parent={ts:"50",text:"earlier question",reply_count:3,latest_reply:"200"};
  const reply={ts:"140",thread_ts:"50",text:"answered"};
  const api={
    history:async p=>{
      assert.equal(p.oldest,"40");
      assert.equal(p.channel,"C1");
      return p.cursor ? {messages:[reply,{ts:"100",text:"opening"},{ts:"200",text:"next day"}]} :
        {messages:[parent],response_metadata:{next_cursor:"next"}};
    },
    replies:async p=>{
      assert.equal(p.ts,"50");
      assert.equal(p.oldest,"100");
      return p.cursor ? {messages:[reply,{ts:"200",text:"too late"}]} :
        {messages:[parent,{ts:"90",text:"early"}],response_metadata:{next_cursor:"more"}};
    }
  };
  const rows=await collect(api,"C1",{oldest:"100",latest:"200"},"40","UTC");
  assert.deepEqual(rows.map(r=>r.text),["opening","answered"]);
  assert.equal(rows[1].parent.text,parent.text);
});

test("incomplete thread access fails instead of returning a partial report",async()=>{
  const api={history:async()=>({messages:[{ts:"5",reply_count:1}]}),
    replies:async()=>{throw Error("missing_scope");}};
  await assert.rejects(collect(api,"C",{oldest:"0",latest:"20"},"0","UTC"),/missing_scope/);
});

test("preview and draft need explicit confirmations",async()=>{
  await assert.rejects(guided("preview",{},{}),/Verify/);
  await assert.rejects(guided("draft",{},{}),/Review/);
  await assert.rejects(guided("send",{},{}),/Unknown/);
});

test("only creates drafts using reviewed addresses",async()=>{
  const input={subject:"Test",body:"Body",approved:true,to:"a@example.org",cc:"b@example.org"};
  const deps={encodeMail:(...args)=>args,gmail:async()=>({users:{drafts:{create:async req=>{
    assert.deepEqual(req.requestBody.message.raw,["Test","Body",input.to,input.cc,""]);
    return {data:{id:"draft"}};
  }}}})};
  assert.deepEqual(await guided("draft",input,deps),{id:"draft"});
  await assert.rejects(guided("draft",{...input,cc:"x@example.org\r\nBcc: y@example.org"},deps),/recipient/);
});
