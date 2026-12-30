"use strict";
const PDF=require("pdfkit");
const fs=require("node:fs");
const path=require("node:path");
const date=d=>new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"long",year:"numeric"});
const navy="#122940",teal="#08776f",gold="#bd9148",muted="#475e6b";
let face;
module.exports=function render(data){
    return new Promise((resolve,reject)=>{
        const doc=new PDF({size:"A4",layout:"landscape",margin:0,info:{Title:"Certificate of Volunteer Service",Author:"Roundhouse Volunteer Hub"}});
        const chunks=[];
        doc.on("error",reject).on("data",c=>chunks.push(c)).on("end",()=>resolve(Buffer.concat(chunks)));
        const {width:w,height:h}=doc.page,c=w/2;
        const line=(x,y,x2,y2,color,weight=1)=>doc.moveTo(x,y).lineTo(x2,y2).lineWidth(weight).stroke(color);
        const text=(value,y,size,font="Helvetica",color=navy,x=c,spacing=0)=>{
            doc.font(font).fontSize(size).fillColor(color);
            const options={lineBreak:false,characterSpacing:spacing};
            doc.text(value,x-doc.widthOfString(value,options)/2,y,options);
        };
        doc.rect(0,0,w,h).fill(navy).rect(15,15,w-30,h-30).fill("#fffef9");
        doc.rect(24,24,w-48,h-48).lineWidth(.8).stroke(gold);
        for(const x of [24,w-24])for(const y of [24,h-24]){
            const dx=x<c?1:-1,dy=y<h/2?1:-1;
            doc.moveTo(x,y).lineTo(x+dx*35,y).lineTo(x,y+dy*35).closePath().fill(teal);
        }
        line(c-133,69,c-32,69,gold);line(c+32,69,c+133,69,gold);
        doc.circle(c,69,22).fill(teal);
        for(const dx of [-6,6]){
            doc.circle(c+dx,65,3.2).lineWidth(1.5).stroke("white");
            doc.moveTo(c+dx-5,77).quadraticCurveTo(c+dx,62,c+dx+5,77).stroke("white");
        }
        text("ROUNDHOUSE VOLUNTEER HUB",104,11,"Helvetica-Bold",teal,c,2);
        text("Certificate of Volunteer Service",143,41,"Times-Roman");
        text("Presented to",207,16,"Times-Italic",muted);
        face ||= Buffer.from(fs.readFileSync(path.join(__dirname,"certificateFont.b64"),"ascii"),"base64");
        doc.registerFont("Name",face).font("Name").fontSize(36);
        const size=Math.min(36,36*690/doc.widthOfString(data.name));
        text(data.name,236+(36-size)*.55,size,"Name",teal);
        line(c-220,293,c+220,293,gold,.7);
        text("In recognition of your time and service to the community.",315,16,"Times-Roman",navy);
        doc.roundedRect(111,364,w-222,86,8).fill("#eaf5f1");
        line(c,380,c,434,"#bbd7cf");
        // Round the full service total once, consistently with My Hours.
        const minutes=Math.round(data.hours*60);
        const duration=[minutes>=60?Math.floor(minutes/60)+" h":"",minutes%60?minutes%60+" min":""].filter(Boolean).join(" ")||"0 min";
        for(const [x,label,n] of [[c-155,"RECORDED TIME",duration],[c+155,data.days===1?"DAY OF SERVICE":"DAYS OF SERVICE",data.days]]){
            text(String(n),377,28,"Helvetica-Bold",teal,x);
            text(label,416,10,"Helvetica-Bold",muted,x,1.2);
        }
        const period=date(data.first)+(data.first===data.last?"":" – "+date(data.last));
        text((data.first===data.last?"Service date":"Service dates")+"     "+period,473,13);
        text("Issued on "+date(data.issued)+" by Roundhouse Volunteer Hub",526,11,"Helvetica",muted);
        doc.end();
    });
};
