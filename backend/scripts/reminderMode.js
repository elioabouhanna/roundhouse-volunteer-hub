"use strict";
const fs=require("node:fs"),dotenv=require("dotenv");
const mode=process.argv[2];
if(!["on","off"].includes(mode))throw Error("Use on or off.");
const raw=fs.readFileSync(".env","utf8"),env=dotenv.parse(raw);
if(mode==="on"&&(!["self","live"].includes(env.SHIFT_EMAIL_MODE)||!env.SHIFT_GMAIL_USER||
 !(env.SHIFT_GMAIL_TOKEN||env.SHIFT_GMAIL_APP_PASSWORD)))throw Error("Configure Gmail before enabling reminders.");
const updated=raw.replace(/^[ \t]*(?:export[ \t]+)?SHIFT_REMINDERS[ \t]*=.*$/gm,"").trimEnd()+"\nSHIFT_REMINDERS="+mode+"\n";
if(dotenv.parse(updated).SHIFT_REMINDERS!==mode)throw Error("Could not validate configuration.");
const file=".env.reminders-"+process.pid;
fs.writeFileSync(file,updated,{flag:"wx",mode:0o600});
try{fs.renameSync(file,".env");}finally{fs.rmSync(file,{force:true});}
console.log("Reminders",mode,"Mail mode",env.SHIFT_EMAIL_MODE||"preview","Restart the server.");
