const test=require("node:test"),assert=require("node:assert/strict");
const {deliver}=require("../utils/shiftEmail");
for(const kind of ["assigned","updated","removed","cancelled"]){
 test("HTML email and fallback for "+kind,async()=>{
  let mail;
  const result=await deliver({title:"A & B",event_date:"2027-01-18",location:"ABC | GPS: 33.88,35.52",description:"<iframe>"},
    {start_time:"11:00",end_time:"14:00"},{first_name:"<img>",email:"person@example.org"},
    {SHIFT_EMAIL_MODE:"live",SHIFT_GMAIL_USER:"fake@gmail.com",SHIFT_GMAIL_APP_PASSWORD:"fake"},
    {async sendMail(m){mail=m;return {accepted:[m.to]}}},kind);
  assert.equal(result,"sent");
  assert.match(mail.html,/A &amp; B/);
  assert.match(mail.text,/Beirut time/);
  assert.doesNotMatch(mail.html,/<img>|<iframe>|GPS:/);
  if(["assigned","updated"].includes(kind)){
    assert.match(mail.html,/destination=33.88%2C35.52/);
    assert.match(mail.html,/Add to Google Calendar/);
  }else{
    assert.doesNotMatch(mail.html,/href=/);
    assert.equal(mail.attachments.length,0);
  }
 });
}
