"use strict";
// An assignment alone is not evidence of attendance.
function participationHistory(shifts,hours,today){
    const recorded=new Set(hours.map(r=>r.shift_id).filter(Boolean));
    const items=hours.map(row=>({...row,recorded:true}));
    for(const shift of shifts){
        if(!shift.event||recorded.has(shift.shift_id)||shift.event.event_date>today)continue;
        const label=shift.event.status==="cancelled"?"Cancelled":shift.absent?"Absent · confirmed by staff":shift.arrival_ms?"Checked in · no hours recorded":"Assigned · no hours recorded";
        items.push({shift,hours_date:shift.event.event_date,recorded:false,label});
    }
    return items.sort((a,b)=>b.hours_date.localeCompare(a.hours_date));
}
if(typeof module!=="undefined")module.exports=participationHistory;
