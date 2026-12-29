"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const file=path.join(__dirname,"..",".env");
const raw=fs.readFileSync(file,"utf8");
const config=require("dotenv").parse(raw);
if(!process.argv[2])throw Error("Provide the path to the Google OAuth web client JSON file.");
const web=JSON.parse(fs.readFileSync(process.argv[2],"utf8")).web;
if(!web?.redirect_uris?.includes("http://localhost:3000/api/calendar/callback")||
 !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(web.client_id||"")||!/^[\w-]+$/.test(web.client_secret||"")){
 throw Error("Choose the correct Google Web application JSON and check its redirect URI.");
}
if(["GCAL_KEY","GCAL_CLIENT_ID","GCAL_CLIENT_SECRET"].some(k=>k in config))throw Error("Calendar settings already present. Keep your existing key.");
fs.appendFileSync(file,"\nGCAL_CLIENT_ID="+web.client_id+"\nGCAL_CLIENT_SECRET="+web.client_secret+"\nGCAL_KEY="+crypto.randomBytes(32).toString("hex")+"\n");
console.log("Calendar configured. Restart the server and open My Profile.");
