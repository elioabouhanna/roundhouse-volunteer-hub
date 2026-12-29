"use strict";
const fs=require("node:fs"),crypto=require("node:crypto"),http=require("node:http");
const {request,token,scope}=require("../utils/gmailSender");
const redirect="http://localhost:3000/api/calendar/callback";
async function authorize(env,user,code,verifier){
  const auth=await token(env,{grant_type:"authorization_code",code,redirect_uri:redirect,code_verifier:verifier});
  if(!auth.refresh_token || !auth.scope?.split(" ").includes(scope))throw Error("Missing consent");
  const profile=await request("https://openidconnect.googleapis.com/v1/userinfo",{
    headers:{Authorization:"Bearer "+auth.access_token}});
  if(profile.email_verified!==true || profile.email?.toLowerCase()!==user)throw Error("Wrong account");
  return require("../utils/calendar").cipher("gmail-sender",auth.refresh_token);
}
function setup(){
  const original=fs.readFileSync(".env","utf8");
  const env=require("dotenv").parse(original);
  const user=(process.argv[2]||"").trim().toLowerCase();
  if(!/^[a-z0-9.]+@gmail\.com$/.test(user)||!env.GCAL_CLIENT_ID||!env.GCAL_CLIENT_SECRET||
     !/^[a-f0-9]{64}$/i.test(env.GCAL_KEY))throw Error("Check the Gmail address and Calendar configuration.");
  process.env.GCAL_KEY=env.GCAL_KEY;
  const random=()=>crypto.randomBytes(32).toString("base64url");
  const state=random(),verifier=random();
  const query=new URLSearchParams({client_id:env.GCAL_CLIENT_ID,redirect_uri:redirect,
    scope:"openid email "+scope,login_hint:user,response_type:"code",access_type:"offline",
    prompt:"consent select_account",state,code_challenge_method:"S256",
    code_challenge:crypto.createHash("sha256").update(verifier).digest("base64url")});
  process.exitCode=1;
  let busy=false;
  const server=http.createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Referrer-Policy","no-referrer");
    if(req.headers.host!=="localhost:3000"||req.method!=="GET"||busy)return res.writeHead(403).end();
    const url=new URL(req.url,redirect);
    if(url.pathname==="/start")return res.writeHead(302,{Location:"https://accounts.google.com/o/oauth2/v2/auth?"+query}).end();
    if(url.pathname!==new URL(redirect).pathname||url.searchParams.get("state")!==state)
      return res.writeHead(400).end("Invalid request.");
    busy=true;
    clearTimeout(timer);
    let status="Setup failed. Check the sender account, consent and test users. Run setup again.";
    try{
      const code=url.searchParams.get("code");
      if(!code)throw Error();
      const encrypted=await authorize(env,user,code,verifier);
      if(fs.readFileSync(".env","utf8")!==original)throw Error();
      const clean=original.replace(/^[ \t]*(?:export[ \t]+)?SHIFT_(?:EMAIL_MODE|GMAIL_USER|GMAIL_TOKEN|GMAIL_APP_PASSWORD)[ \t]*=.*$/gm,"");
      const updated=clean+"\nSHIFT_EMAIL_MODE=self\nSHIFT_GMAIL_USER="+user+"\nSHIFT_GMAIL_TOKEN="+encrypted+"\n";
      const temp=".env."+random();
      try{
        fs.writeFileSync(temp,updated,{flag:"wx",mode:0o600});
        fs.renameSync(temp,".env");
      }finally{fs.rmSync(temp,{force:true});}
      process.exitCode=0;
      status="Sender connected in self mode. Close this tab. No email sent during setup.";
    }catch{/* Never log OAuth responses. */}
    console.log(status);
    res.writeHead(process.exitCode?400:200,{"Content-Type":"text/plain"}).end(status);
    server.close();
  });
  const timer=setTimeout(()=>{server.close();console.error("Setup expired.");},300000);
  server.on("error",()=>{clearTimeout(timer);console.error("Stop the app on port 3000 first.");});
  server.listen(3000,"127.0.0.1",()=>console.log("Open http://localhost:3000/start within five minutes and choose "+user));
}
if(require.main===module)setup();
module.exports={authorize};
