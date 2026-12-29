"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const classify=require("../utils/sentiment");
const reviews=require("../controllers/reviews");
const {sequelize}=require("../models");
test("English sentiment, negation and weak evidence",()=>{
 assert.equal(classify("great but awful"),"Mixed");
 for(const text of ["great event","excellent team","friendly and helpful","well organized"])assert.equal(classify(text),"Positive");
 for(const text of ["terrible planning","not good","badly organized","I did not enjoy it","not organized","poorly organized","very rude"])assert.equal(classify(text),"Negative");
 for(const text of ["???","Tuesday 3pm"])assert.equal(classify(text),"Unclear");
});
function response(){
 return {set(){},status(n){this.code=n;return this;},json(value){this.body=value;}};
}
const request=()=>({params:{id:"15"},session:{volunteerId:8},body:{volunteer_id:99,rating:1,feedback:"Excellent team"}});
test("Reject invalid review inputs before DB access",async()=>{
 for(const [rating,feedback] of [[0,"yes"],[6,"yes"],[2.5,"hi"],[1,"  "],[4,"x".repeat(1001)]]){
  const res=response();await reviews.save({...request(),body:{rating,feedback}},res);
  assert.equal(res.code,400);
 }
});
test("Use session identity, require recorded attendance, and update one review",async t=>{
 const {DatabaseSync}=require("node:sqlite");
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 db.exec(`CREATE TABLE events(event_id INTEGER,title TEXT,event_date TEXT,status TEXT);
 CREATE TABLE shifts(shift_id INTEGER,event_id INTEGER);
 CREATE TABLE shift_assignments(shift_id INTEGER,volunteer_id INTEGER);
 CREATE TABLE volunteer_hours(shift_id INTEGER,volunteer_id INTEGER,hours REAL);
 CREATE TABLE event_reviews(event_id INTEGER,volunteer_id INTEGER,rating INTEGER,feedback TEXT,sentiment TEXT,updated_at TEXT,PRIMARY KEY(event_id,volunteer_id));
 INSERT INTO events VALUES (15,'Garden','2026-01-01','completed');
 INSERT INTO shifts VALUES (10,15),(11,15);
 INSERT INTO shift_assignments VALUES (10,8),(11,8),(10,99);
 INSERT INTO volunteer_hours VALUES (NULL,8,2),(10,99,3);`);
 t.mock.method(sequelize,"transaction",async fn=>fn({}));
 t.mock.method(sequelize,"query",async(sql,{bind})=>{
  const statement=db.prepare(sql.replace(" FOR UPDATE","").replace("ON DUPLICATE KEY UPDATE","ON CONFLICT(event_id,volunteer_id) DO UPDATE SET").replaceAll("NOW()","CURRENT_TIMESTAMP"));
  return statement.all(bind);
 });
 const invoke=async(method,req=request())=>{const res=response();await method(req,res);return res;};
 assert.equal((await invoke(reviews.save)).code,403);
 db.exec("INSERT INTO volunteer_hours VALUES (10,8,2),(11,8,1)");
 for(const status of ["upcoming","cancelled"]){
  db.exec("UPDATE events SET status='"+status+"'");
  assert.equal((await invoke(reviews.save)).code,403);
 }
 db.exec("UPDATE events SET status='completed'");
 assert.equal((await invoke(reviews.mine)).body.data.length,1);
 assert.equal((await invoke(reviews.save)).body.success,true);
 const req=request();req.body.rating=5;
 assert.equal((await invoke(reviews.save,req)).body.success,true);
 const items=(await invoke(reviews.staff)).body.data;
 assert.equal(items.length,1);assert.equal(items[0].rating,5);
 assert.equal(items[0].sentiment,"Positive");
 assert.equal(items[0].volunteer_id,undefined);
 req.session.volunteerId=99;
 assert.equal((await invoke(reviews.mine,req)).body.data[0].feedback,null);
});
test("Separate praise and improvement requests",()=>{
 for(const text of ["overall good experience need more supervision","Friendly staff but poor communication","Great day. Not enough support.","Rude manager and helpful team"])
  assert.equal(classify(text),"Mixed");
 assert.equal(classify("We need better directions"),"Negative");
 assert.equal(classify("The team was very helpful"),"Positive");
});
test("Dashboard recalculates older labels without disclosing comments",async t=>{
 t.mock.method(sequelize,"query",async()=>[{rating:4,feedback:"good experience need more supervision",sentiment:"Positive"},{rating:2,feedback:"terrible"}]);
 const res=response();await reviews.summary({},res);
 assert.deepEqual(res.body.data,{tones:{Positive:0,Mixed:1,Negative:1,Unclear:0},ratings:[0,1,0,1,0],total:2,average:"3.0"});
});
