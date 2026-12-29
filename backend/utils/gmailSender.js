"use strict";
const scope="https://www.googleapis.com/auth/gmail.send";
async function request(url,options){
  const response=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!response.ok) throw Error("Google request failed");
  return response.json();
}
async function token(env,params){
  const data=await request("https://oauth2.googleapis.com/token",{
    method:"POST",body:new URLSearchParams({client_id:env.GCAL_CLIENT_ID,
      client_secret:env.GCAL_CLIENT_SECRET,...params})
  });
  if(!data.access_token) throw Error("Missing access token");
  return data;
}
function sender(env){
  return {async sendMail(mail){
    const refresh_token=require("./calendar").cipher("gmail-sender",env.SHIFT_GMAIL_TOKEN,true);
    const auth=await token(env,{grant_type:"refresh_token",refresh_token});
    const builder=require("nodemailer").createTransport({streamTransport:true,buffer:true,
      newline:"windows",disableFileAccess:true,disableUrlAccess:true});
    const mime=await builder.sendMail(mail);
    const result=await request("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{
      method:"POST",headers:{Authorization:"Bearer "+auth.access_token,"Content-Type":"application/json"},
      body:JSON.stringify({raw:mime.message.toString("base64url")})
    });
    return {accepted:result.id?[mail.to]:[]};
  }};
}
module.exports={request,token,sender,scope};
