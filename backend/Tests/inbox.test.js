"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {sequelize}=require("../models"),requests=require("../controllers/cancellations");
const inbox=require("../controllers/inbox");
const staff={userId:3,role:"staff"},person={userId:3,role:"volunteer",volunteerId:12};
function res(){return {set(){},status(n){this.code=n;return this;},json(b){this.body=b;}};}
const post={title:"Team update",announcement_id:9,updated_at:new Date()};
test("Reject unknown roles and incomplete sessions",async()=>{
 for(const session of [null,{role:"other",userId:1},{role:"volunteer",userId:1}]){
  const r=res();await inbox.list({session},r);assert.equal(r.code,403);
 }
});
test("Validate receipt batches before querying",async()=>{
 for(const keys of [[],null,["x"],Array(51).fill("a".repeat(64))]){
  const r=res();await inbox.read({session:staff,body:{keys}},r);assert.equal(r.code,400);
 }
});
test("Personal feed uses session volunteer for every personal source and hides reasons",async t=>{
 const history=t.mock.method(requests,"history",async()=>[{status:"approved",assignment_id:4,title:"Food",decided_at:new Date(),reason:"private"}]);
 const calls=t.mock.method(sequelize,"query",async sql=>sql.includes("announcements")?[post]:[]);
 const r=res();await inbox.list({session:person,query:{person:88}},r);
 assert.equal(history.mock.calls[0].arguments[0],12);
 for(const call of calls.mock.calls.slice(1,3))assert.equal(call.arguments[1].bind.person,12);
 assert.equal(r.body.data.length,2);assert.ok(!JSON.stringify(r.body).includes("private"));
});
test("Read state is account-specific, idempotent and excludes unseen arrivals",async t=>{
 const posts=[post],seen=new Set();
 t.mock.method(requests,"history",async()=>[]);
 t.mock.method(sequelize,"query",async(sql,{bind:b})=>{
  if(sql.includes("announcements"))return posts;
  if(sql.startsWith("INSERT")){seen.add(b.aud+b.account+b.s0);return [];}
  if(sql.includes("notification_reads"))return Object.values(b).filter(k=>seen.has(b.aud+b.account+k)).map(item_key=>({item_key}));
  return [];
 });
 async function run(session,keys){
  const r=res();await (keys?inbox.read:inbox.list)({session,body:{keys}},r);return r.body.data;
 }
 const [first]=await run(staff);
 posts.push({...post,announcement_id:10});
 for(let i=0;i<2;i++)assert.equal((await run(staff,[first.key])).filter(n=>n.read).length,1);
 assert.equal(seen.size,1);
 for(const s of [person,{...staff,userId:5}])assert.ok((await run(s,[first.key])).every(n=>!n.read));
 assert.equal(seen.size,1);
});
test("Recent feed is capped and edits create fresh keys",async t=>{
 const posts=Array.from({length:55},(_,i)=>({...post,announcement_id:i,updated_at:new Date(1000+i)}));
 t.mock.method(sequelize,"query",async sql=>sql.includes("announcements")?posts:[]);
 t.mock.method(requests,"history",async()=>[]);
 const feed=()=>inbox.feed(inbox.owner(staff));
 const data=await feed();assert.equal(data.length,50);assert.equal(data[0].stamp,1054);
 posts.at(-1).title="Changed";assert.notEqual((await feed())[0].key,data[0].key);
});
