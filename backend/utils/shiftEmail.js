"use strict";
const moment=require("moment-timezone");
const zone="Asia/Beirut";
const safe=value=>String(value||"").replace(/[\r\n]+/g," ").trim();
function message(event,shift,person,kind="assigned"){
    const [location,pin]=safe(event.location).split(" | GPS: ");
    const venue=location||(pin?"Pinned meeting point":"Location to be confirmed");
    const map=(pin||location)?"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(pin||location):"";
    const title=safe(event.title);
    const at=time=>moment.tz(event.event_date+" "+time.slice(0,5),"YYYY-MM-DD HH:mm",true,zone);
    const start=at(shift.start_time),end=at(shift.end_time);
    if(!start.isValid()||!end.isAfter(start))throw Error("Invalid shift");
    const utc=date=>date.clone().utc().format("YYYYMMDD[T]HHmmss[Z]");
    const details=safe(event.description);
    const params=new URLSearchParams({action:"TEMPLATE",text:title,dates:utc(start)+"/"+utc(end),ctz:zone,location,details});
    const closed=["cancelled","removed","approved"].includes(kind);
    const calendar="https://calendar.google.com/calendar/render?"+params;
    const esc=x=>x.replace(/\\/g,"\\\\").replace(/[,;]/g,c=>"\\"+c);
    function fold(line){
        let out="",n=0;
        for(const ch of line){
            const bytes=Buffer.byteLength(ch);
            if(n+bytes>75){out+="\r\n ";n=1;}
            out+=ch;n+=bytes;
        }
        return out;
    }
    const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Roundhouse//Volunteer Hub//EN","BEGIN:VEVENT",
        "UID:shift-"+Number(shift.shift_id||0)+"@roundhouse.local","DTSTAMP:"+utc(moment()),
        "DTSTART:"+utc(start),"DTEND:"+utc(end),"SUMMARY:"+esc(title),"LOCATION:"+esc(location),
        "DESCRIPTION:"+esc(details),"END:VEVENT","END:VCALENDAR",""].map(fold).join("\r\n");
    const text=[
        "Hi "+(safe(person.first_name)||"there")+",","",
        ({approved:"Your cancellation was approved. You are no longer assigned to ",rejected:"Your cancellation request was declined. You are still assigned to ",reminder:"A reminder about your upcoming shift for ",assigned:"You have been assigned to ",updated:"Your shift details have changed for ",cancelled:"This event has been cancelled. Please remove this shift from your calendar. ",removed:"You are no longer assigned. Please remove this shift from your calendar. "})[kind]+title+".",
        start.format("dddd, D MMMM YYYY")+" · "+start.format("HH:mm")+"–"+end.format("HH:mm")+" (Beirut time)",
        venue,details,"",
        ...(!closed&&map?["Directions in Google Maps",map,""]:[]),
        ...(closed?[]:[kind==="updated"?"If sync is connected, no action is needed. Otherwise update your saved copy or use this link.":"Only add manually if automatic sync is off.",calendar,""]),
        "Check My Shifts for any later changes. If you cannot attend, reply to the coordinator.","Roundhouse Volunteer Hub"
    ].join("\n");
    const html=require("./shiftCard")({kind,title,name:safe(person.first_name)||"there",
        date:start.format("dddd, D MMMM YYYY"),time:start.format("HH:mm")+"–"+end.format("HH:mm")+" (Beirut time)",
        venue,details,map,calendar});
    return {html,subject:(["approved","rejected"].includes(kind)?"Shift cancellation "+kind:"Shift "+kind)+" · "+title+" · "+start.format("D MMM YYYY"),text,calendar,ics};
}
async function deliver(event,shift,person,env=process.env,transport,kind="assigned"){
    try{
        const {subject,text,html,ics}=message(event,shift,person,kind);
        const mail={subject,text,html,attachments:["removed","cancelled","reminder","approved","rejected"].includes(kind)?[]:[{filename:"shift.ics",content:ics,contentType:"text/calendar"}]};
        const to=String(person.email||"").trim();
        if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)||/@.*\.(invalid|test|example)$/i.test(to))return "skipped";
        const mode=env.SHIFT_EMAIL_MODE;
        if(!["self","live"].includes(mode)||env.NODE_ENV==="test")return "preview";
        const user=String(env.SHIFT_GMAIL_USER||"").trim();
        if(!/^[a-z0-9._+-]+@gmail\.com$/i.test(user)||(!env.SHIFT_GMAIL_TOKEN&&!env.SHIFT_GMAIL_APP_PASSWORD))return "failed";
        const sender=transport||(env.SHIFT_GMAIL_TOKEN?require("./gmailSender").sender(env):require("nodemailer").createTransport({
            service:"gmail",auth:{user,pass:env.SHIFT_GMAIL_APP_PASSWORD},
            connectionTimeout:6000,greetingTimeout:6000,socketTimeout:10000
        }));
        const recipient=mode==="self"?user:to;
        const result=await sender.sendMail({...mail,from:{name:"Roundhouse Volunteer Hub",address:user},to:recipient});
        return result.accepted?.length?(mode==="self"?"self":"sent"):"failed";
    }catch{return "failed";}
}
module.exports={message,deliver};
