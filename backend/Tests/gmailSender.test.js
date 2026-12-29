"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {deliver}=require("../utils/shiftEmail"),{authorize}=require("../scripts/setupGmail");
const {scope}=require("../utils/gmailSender");
test("Google sender verification, private test and live envelope",async t=>{
  process.env.GCAL_KEY="ab".repeat(32);
  const user="testsender@gmail.com",env={SHIFT_GMAIL_USER:user,SHIFT_EMAIL_MODE:"self"};
  let email="wrong@gmail.com",fail=false;
  const sent=[];
  t.mock.method(global,"fetch",async(url,o)=>{
    let data;
    if(url.endsWith("/token"))data={scope,access_token:"fake",refresh_token:"fake-refresh"};
    else if(url.endsWith("/userinfo"))data={email,email_verified:true};
    else{
      assert.equal(url,"https://gmail.googleapis.com/gmail/v1/users/me/messages/send");
      assert.equal(o.headers.Authorization,"Bearer fake");
      sent.push(Buffer.from(JSON.parse(o.body).raw,"base64url").toString());
      data={id:"accepted"};
    }
    return {ok:!fail,json:async()=>data};
  });
  await assert.rejects(authorize(env,user,"code","verifier"),/Wrong account/);
  email=user;
  env.SHIFT_GMAIL_TOKEN=await authorize(env,user,"code","verifier");
  const send=(kind,address="person@example.org")=>deliver({title:"Food",event_date:"2027-01-15"},
    {start_time:"09:00",end_time:"12:00"},{email:address},env,undefined,kind);
  assert.equal(await send(),"self");
  assert.match(sent[0],/To: testsender@gmail.com/);
  assert.doesNotMatch(sent[0],/person@example.org/);
  assert.match(sent[0],/shift.ics/);
  env.SHIFT_EMAIL_MODE="live";
  assert.equal(await send("removed"),"sent");
  assert.match(sent[1],/To: person@example.org/);
  assert.doesNotMatch(sent[1],/shift.ics/);
  assert.equal(await send("assigned","demo@example.invalid"),"skipped");
  fail=true;
  assert.equal(await send(),"failed");
  env.SHIFT_EMAIL_MODE="preview";
  assert.equal(await send(),"preview");
  assert.equal(sent.length,2);
});
