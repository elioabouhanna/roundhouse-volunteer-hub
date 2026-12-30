"use strict";
const PDF=require("pdfkit"),fs=require("node:fs"),path=require("node:path");
const font=Buffer.from(fs.readFileSync(path.join(__dirname,"certificateFont.b64"),"ascii"),"base64");
module.exports=({title,columns,period,issued,rows})=>new Promise((resolve,reject)=>{
 const doc=new PDF({size:"A4",layout:"landscape",margin:0,autoFirstPage:false,info:{Title:title}});
 const parts=[];
 doc.on("data",b=>parts.push(b)).on("end",()=>resolve(Buffer.concat(parts))).on("error",reject);
 doc.registerFont("body",font);
 const widths=columns.length===5?[280,90,130,130,130]:columns[3]==="Volunteer"?[214,96,64,196,108,82]:[258,110,120,80,96,96];
 let page=0,y;
 function print(text,x,top,size,color,bold=false){
   doc.font(bold?"Helvetica-Bold":"body").fontSize(size).fillColor(color).text(text,x,top,{lineBreak:false});
 }
 function header(){
   doc.addPage();page++;
   doc.rect(0,0,842,7).fill("#08776f");
   print("ROUNDHOUSE   /   VOLUNTEER HUB",41,30,10,"#08776f",true);
   print(title,41,53,23,"#122940",true);
   print(period+"     |     "+rows.length+" records",41,85,10,"#475e6b");
   doc.rect(41,112,760,28).fill("#122940");
   let x=51;
   columns.forEach((label,i)=>{print(label,x,121,10,"white",true);x+=widths[i];});
   print("Generated "+issued+"    /    Beirut time    /    Staff use only",41,559,9,"#475e6b");
   print("Page "+page,740,559,9,"#08776f",true);
   y=140;
 }
 header();
 rows.forEach((row,n)=>{
   doc.font("body").fontSize(9);
   const values=row.map(v=>String(v).replace(/\s+/g," ").trim());
   const height=14+Math.max(...values.map((v,i)=>doc.heightOfString(v,{width:widths[i]-20})));
   if(y+height>542)header();
   if(n%2===0)doc.rect(41,y,760,height).fill("#edf6f5");
   let x=51;
   values.forEach((s,i)=>{
     doc.font("body").fontSize(9).fillColor("#122940").text(s,x,y+6,{width:widths[i]-20});
     x+=widths[i];
   });
   y+=height;
 });
 doc.end();
});
