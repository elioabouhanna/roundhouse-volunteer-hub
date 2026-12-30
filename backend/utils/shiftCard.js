"use strict";
const escapeHtml = value => String(value).replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

module.exports = function shiftCard({kind,title,name,date,time,venue,details,map,calendar}) {
  const h = escapeHtml;
  const closed = ["cancelled","removed","approved"].includes(kind);
  const heading = {approved:"Cancellation approved",rejected:"Cancellation declined",reminder:"Shift reminder",assigned:"Shift assigned", updated:"Shift updated",
    cancelled:"Event cancelled", removed:"Assignment removed"}[kind];
  const intro = {approved:"Staff approved your request. You no longer need to attend this shift.",rejected:"Staff declined your cancellation request. You are still scheduled. Please reply if you cannot attend.",reminder:"Your shift starts within 24 hours. Please check the meeting point and allow time to get there.",assigned:"You’re on the team for this shift.",
    updated:"Your shift details have changed. Please check the new details below.",
    cancelled:"This event has been cancelled. You don’t need to attend.",
    removed:"You’re no longer scheduled for this shift."}[kind];
  const row = (label,value) => `<tr><td style="padding:12px 16px;border-bottom:1px solid #dbe8e7">
    <div style="font-size:12px;letter-spacing:1px;color:#476663;text-transform:uppercase">${label}</div>
    <strong style="font-size:16px">${h(value)}</strong></td></tr>`;
  const button = (url,label,primary) => `<a href="${h(url)}" style="display:inline-block;margin:4px 6px 4px 0;padding:11px 16px;border:1px solid #10766e;border-radius:8px;text-decoration:none;font-size:14px;font-weight:bold;color:${primary?"white":"#10675f"};background:${primary?"#10766e":"white"}">${label}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
  <body style="margin:0;background:#f1f5f8;font:16px/1.5 Arial,sans-serif;color:#172536">
  <div style="padding:24px 10px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" style="max-width:580px;background:white;border-radius:15px;border:1px solid #dfe5ea;overflow-wrap:anywhere">
  <tr><td style="background:#122031;color:white;padding:19px 24px;border-radius:14px 14px 0 0;border-bottom:4px solid #20b2a4">
  <strong style="font-size:21px">Roundhouse</strong> &nbsp; <span style="color:#a9e7df;font-size:14px">Volunteer Hub</span></td></tr>
  <tr><td style="padding:25px 24px">
  <strong style="color:${closed?"#a13b32":"#106c63"};font-size:13px;letter-spacing:1px">${heading.toUpperCase()}</strong>
  <h1 style="font-size:25px;line-height:1.25;margin:7px 0 18px">${h(title)}</h1>
  Hi ${h(name)},<br>${intro}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;background:#f2f9f8;border-radius:10px">
  ${row("Date",date)}${row("Time",time)}${row("Meeting point",venue)}</table>
  ${closed?"If you added this shift manually, remove it from your calendar.":`
  ${details?`<p>${h(details)}</p>`:""}
  ${map?button(map,"Get directions",true):""}${button(calendar,"Add to Google Calendar",!map)}
  <p style="color:#536479;font-size:14px">If automatic sync is on, your calendar updates automatically. ${kind==="updated"?"If you saved a copy manually, edit it to avoid a duplicate.":"Otherwise, use the calendar button once."}</p>`}
  </td></tr><tr><td style="padding:17px 24px;border-top:1px solid #e3e9ee;font-size:14px;color:#526174">
  Questions? Reply to this email to reach your coordinator.</td></tr></table></div></body></html>`;
};
