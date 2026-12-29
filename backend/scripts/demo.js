"use strict";
const fs=require("node:fs"), path=require("node:path"), os=require("node:os");
const crypto=require("node:crypto");
const keys={
 volunteers:["volunteer_id"],skills:["skill_id"],events:["event_id"],shifts:["shift_id"],
 volunteer_skills:["volunteer_id","skill_id"],volunteer_accounts:["account_id"],
 shift_assignments:["assignment_id"],volunteer_hours:["hours_id"],announcements:["announcement_id"]
};
const tables=Object.keys(keys);
const empty=()=>Object.fromEntries(tables.map(t=>[t,[]]));
function ensure(ok,message){if(!ok)throw Object.assign(new Error(message),{safe:true});}
const digest=row=>crypto.createHash("sha256").update(JSON.stringify(row,Object.keys(row).sort())).digest("hex");
const key=(t,r)=>keys[t].map(k=>r[k]).join(",");
const receipt=data=>Object.fromEntries(tables.map(t=>[t,Object.fromEntries(data[t].map(r=>[key(t,r),digest(r)]))]));
function owned(data,manifest){
 const found=empty();
 for(const t of tables){
  for(const row of data[t]){
   const expected=manifest[t][key(t,row)];
   if(!expected)continue;
   ensure(expected===digest(row),"Edited demo row in "+t+". Cleanup stopped.");
   found[t].push(row);
  }
  ensure(found[t].length===Object.keys(manifest[t]).length,"Missing demo rows in "+t+". Cleanup stopped.");
 }
 for(const t of tables)for(const r of data[t]){
  if(manifest[t][key(t,r)])continue;
  for(const parent of ["volunteers","skills","events","shifts"]){
   if(parent!==t)ensure(!manifest[parent][r[keys[parent][0]]],"Another record references demo data in "+parent+". Cleanup stopped.");
  }
 }
 return found;
}
function generate(base,author,today){
 const d=empty();
 const next=t=>base[t].reduce((max,r)=>Math.max(max,r[keys[t][0]]),0)+d[t].length+1;
 const day=n=>new Date(Date.parse(today+"T12:00:00Z")+86400000*n).toISOString().slice(0,10);
 const first="Maya Jad Nour Karim Lea Rami Yara Sami Rita Ali Mira Ziad Jana Marwan Tania".split(" ");
 const last="Khoury Haddad Saad Mansour Daher Nassar Farah Salem Karam Aoun".split(" ");
 const skills="First Aid|Logistics|Communication|Photography|Teamwork|Event Management|Sports|Tutoring|Translation|Food Safety|Registration|Fundraising|Graphic Design|Social Media|Public Speaking|Gardening|Recycling|Childcare|Mentoring|Data Entry".split("|").map(skill_name=>{
  let skill=base.skills.find(r=>r.skill_name.trim().toLowerCase()===skill_name.toLowerCase());
  if(!skill){skill={skill_id:next("skills"),skill_name};d.skills.push(skill);}
  return skill.skill_id;
 });
 for(let i=0;i<150;i++){
  const volunteer_id=next("volunteers"),email="rh9-"+String(i+1).padStart(3,"0")+"@example.invalid";
  const created_at=day(-240+i)+" 09:00:00";
  d.volunteers.push({volunteer_id,first_name:first[i%15],last_name:last[Math.floor(i/15)],email,
   phone:(i<100?"+1 202 555 01":"+1 212 555 01")+String(i%100).padStart(2,"0"),status:i<125?"active":"inactive",created_at});
  if(i<100)d.volunteer_accounts.push({account_id:next("volunteer_accounts"),volunteer_id,email,created_at});
  for(const offset of [0,3,7,...(i%3===0?[12]:[])])d.volunteer_skills.push({volunteer_id,skill_id:skills[(i*7+offset+Math.floor(i/20))%20]});
 }
 const projects=[
 ["Winter pantry","Pack food parcels and label collection boxes."],
 ["Clean coast","Sort shoreline litter and weigh recyclable material."],
 ["Reading club","Pair readers with children and prepare story stations."],
 ["Community garden","Plant herbs and repair the irrigation lines."],
 ["School supplies drive","Assemble stationery kits and coordinate pickup."]
 ];
 const towns=["Beirut","Jounieh","Byblos","Tripoli","Saida"];
 const time=h=>String(h).padStart(2,"0")+":00:00";
 for(let i=0;i<25;i++){
  const [name,description]=projects[i%5],location=towns[(i+Math.floor(i/5))%5];
  const event_id=next("events"),offset=i<15?(i-15)*5:2+(i-15)*4,event_date=day(offset);
  const status=i<15?"completed":i<23?"upcoming":"cancelled";
  d.events.push({event_id,title:name+" · "+location,description,location,event_date,status});
  for(let j=0;j<3;j++){
   const shift_id=next("shifts"),h=8+j*3;
   d.shifts.push({shift_id,event_id,start_time:time(h),end_time:time(h+3),capacity:5+(i+j)%4});
   if(status==="cancelled")continue;
   for(let k=0;k<5;k++){
    const n=(i*17+j*5+k)%125,volunteer_id=d.volunteers[n].volunteer_id;
    d.shift_assignments.push({assignment_id:next("shift_assignments"),shift_id,volunteer_id,assigned_at:day(Math.min(offset-3,-1))+" 11:00:00"});
    if(i<15&&!(j===2&&k===4))d.volunteer_hours.push({hours_id:next("volunteer_hours"),volunteer_id,shift_id,hours_date:event_date,hours:k===0?2.5:3});
   }
  }
 }
 const notes=["Bring a reusable water bottle.","Check your shift time before leaving home.","Meet the shift lead at registration.","Wear comfortable closed shoes."];
 for(let i=0;i<12;i++){
  const e=d.events[15+i%8],created_at=day(-i)+" 08:00:00";
  d.announcements.push({announcement_id:next("announcements"),created_by:author,title:"[Demo] "+(i<8?"Team briefing · ":"Reminder · ")+e.title,
   message:"Our "+e.location+" activity is scheduled for "+e.event_date+". "+notes[(i+Math.floor(i/8))%4],created_at,updated_at:created_at});
 }
 return d;
}
module.exports={generate,empty,receipt,owned,keys};
async function main(){
 const mode=process.argv[2]||"preview";
 ensure(["preview","apply","remove"].includes(mode),"Use preview, apply or remove.");
 const {development:c,test}=require("../config/config");
 ensure(c.database==="roundhouse_volunteer_hub_dev"&&test.database.toLowerCase()!==c.database&&
 ["localhost","127.0.0.1","::1"].includes(c.host)&&(!process.env.NODE_ENV||process.env.NODE_ENV==="development"),
 "Only local roundhouse_volunteer_hub_dev is allowed.");
 const file=path.join(os.homedir(),"Roundhouse-demo9-"+c.port+".json");
 const db=await require("mysql2/promise").createConnection({host:c.host,port:c.port,user:c.username,password:c.password,database:c.database,dateStrings:true});
 const query=async(sql,args=[])=>(await db.query(sql,args))[0];
 const snapshot=async()=>{
  const data=empty();
  for(const t of tables)data[t]=await query("SELECT * FROM "+t+" FOR UPDATE");
  return data;
 };
 try{
  ensure((await query("SELECT GET_LOCK('roundhouse_demo9',1) AS acquired"))[0].acquired===1,"Demo installer busy.");
  const info=await query("SELECT LOWER(TABLE_NAME) AS t, ENGINE AS engine, AUTO_INCREMENT AS ai FROM information_schema.tables WHERE table_schema=DATABASE()");
  ensure(tables.every(t=>info.some(r=>r.t===t&&r.engine==="InnoDB")),"Expected migrated InnoDB tables.");
  const refs=await query("SELECT LOWER(TABLE_NAME) AS child, LOWER(REFERENCED_TABLE_NAME) AS parent, COLUMN_NAME AS col FROM information_schema.key_column_usage WHERE referenced_table_schema=DATABASE() AND referenced_table_name IS NOT NULL");
  const extra={calendar_links:{volunteer_id:"volunteers"},volunteer_availability:{volunteer_id:"volunteers"},volunteer_unavailability:{volunteer_id:"volunteers"},shift_skills:{shift_id:"shifts",skill_id:"skills"}};
  for(const r of refs)if(tables.includes(r.parent)&&extra[r.child]?.[r.col]!==r.parent)ensure(tables.includes(r.child)&&["volunteers","skills","events","shifts"].includes(r.parent)&&r.col===keys[r.parent][0],"Unexpected relationship. Review schema first.");
  await query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE");
  await db.beginTransaction();
  const base=await snapshot();
  if(fs.existsSync(file)){
   const manifest=JSON.parse(fs.readFileSync(file,"utf8"));
   const data=owned(base,manifest);
   if(mode!=="remove"){console.log("Demo already present. No changes.");return;}
   for(const [table,columns] of Object.entries(extra)){
    if(!info.some(r=>r.t===table))continue;
    const links=await query("SELECT * FROM "+table+" FOR UPDATE");
    for(const link of links)for(const [column,parent] of Object.entries(columns))
     ensure(!manifest[parent][link[column]],"Saved scheduling preferences reference demo records. Cleanup stopped.");
   }
   for(const t of [...tables].reverse()){
    if(!data[t].length)continue;
    const cols=keys[t],list=data[t].map(row=>cols.map(k=>row[k]));
    const result=await query("DELETE FROM "+t+" WHERE ("+cols.join(",")+") IN (?)",[cols.length===1?list.flat():list]);
    ensure(result.affectedRows===list.length,"Unexpected deletion count.");
   }
   await db.commit();
   fs.unlinkSync(file);
   console.log("Demo removed.");
   return;
  }
  ensure(mode!=="remove","No local receipt. Nothing removed.");
  const staff=await query("SELECT user_id,email FROM staff_users ORDER BY user_id FOR UPDATE");
  ensure(staff.length,"A staff author is required.");
  ensure(![...base.volunteers,...base.volunteer_accounts,...staff].some(r=>/^rh9-\d+@example\.invalid$/i.test(r.email)),"Demo email already exists. Check the original receipt.");
  const today=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Beirut"});
  const d=generate(base,null,today);
  ensure(!d.events.some(e=>base.events.some(r=>r.title.toLowerCase()===e.title.toLowerCase())),"Matching event found. Review existing records.");
  for(const t of tables){
   const ai=info.find(r=>r.t===t).ai;
   if(ai&&d[t].length&&ai>d[t][0][keys[t][0]]){
    const col=keys[t][0],delta=ai-d[t][0][col];
    const ids=new Set(d[t].map(r=>r[col]));
    for(const rows of Object.values(d))for(const row of rows)if(ids.has(row[col]))row[col]+=delta;
   }
   console.log(t,d[t].length);
  }
  console.log("Receipt path",file);
  if(mode==="preview"){console.log("Preview only.");return;}
  const bcrypt=require("bcrypt");
  for(const account of d.volunteer_accounts)account.password_hash=await bcrypt.hash(crypto.randomBytes(32).toString("hex"),10);
  for(const t of tables){
   if(!d[t].length)continue;
   const cols=Object.keys(d[t][0]);
   await query("INSERT INTO "+t+" ("+cols.map(c=>"`"+c+"`").join(",")+") VALUES ?",[d[t].map(row=>cols.map(k=>row[k]))]);
  }
  const after=await snapshot(),added=empty();
  for(const t of tables){
   const ids=new Set(d[t].map(row=>key(t,row)));
   added[t]=after[t].filter(row=>ids.has(key(t,row)));
   ensure(added[t].length===d[t].length,"Verification failed.");
  }
  fs.writeFileSync(file,JSON.stringify(receipt(added)),{flag:"wx",mode:0o600});
  await db.commit();
  console.log("Demo installed. Keep the receipt for cleanup.");
 }finally{try{await db.rollback();}finally{await db.end();}}
}
if(require.main===module)main().catch(e=>{console.error(e.safe?e.message:e.code||"Check configuration and receipt.");process.exitCode=1;});
