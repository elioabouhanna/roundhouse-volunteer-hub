"use strict";
// Two-class multinomial naive Bayes, equal priors, Laplace smoothing.
// Short original training examples. Abstain on weak or unseen signals.
const examples=[
 ["excellent organization and helpful staff","friendly team and clear directions",
 "great experience i loved it","i enjoyed the event very much","good communication",
 "everything went smoothly","well organized and easy to follow","amazing work wonderful people",
 "very happy with the schedule","fantastic day thank you","fun rewarding experience",
 "staff were kind supportive and welcoming","safe and comfortable","i would recommend this",
 "perfect planning and efficient service","beautiful event and useful training","outstanding coordination","nice people i liked it","love this awesome event","helpful and organized team","enjoy the activities","easy to attend"],
 ["terrible organization and rude staff","unfriendly team and confusing directions",
 "awful experience i hated it","i disliked the event very much","bad communication",
 "everything went wrong","badly managed and hard to follow","horrible work careless people",
 "very disappointed with the schedule","frustrating day long delays","boring stressful experience",
 "staff were late unhelpful and disrespectful","unsafe and uncomfortable","i would avoid this",
 "poor planning and slow service","chaotic event and useless training","disorganized coordination","mean people i regret it","hate this disappointing event","unhelpful and messy team","poorly planned","badly coordinated","difficult to attend"]
];
examples[0].push("smooth check in","punctual coordinator","informative briefing","adequate supplies","welcoming atmosphere","responsive supervisors","clear instructions","effective teamwork","clean venue","accessible entrance","reliable transport","attentive leaders");
examples[1].push("chaotic check in","absent coordinator","misleading briefing","insufficient supplies","hostile atmosphere","unresponsive supervisors","unclear instructions","ineffective teamwork","dirty venue","inaccessible entrance","unreliable transport","inattentive leaders");
const words=s=>s.toLowerCase().replace(/(badly|poorly) organized\b/g,"disorganized").replace(/’/g,"'").match(/[a-z']+|[.!?,;]/g)||[];
const counts=examples.map(group=>{
 const map=new Map();
 for(const line of group)for(const word of words(line))map.set(word,(map.get(word)||0)+1);
 return map;
});
const vocab=new Set(counts.flatMap(c=>[...c.keys()]));
const totals=counts.map(c=>[...c.values()].reduce((a,b)=>a+b,vocab.size));
function estimate(text){
 let score=0,negate=0;
 for(const w of words(text)){
  if(/^[.!?,;]$|^(but|however)$/.test(w)){negate=0;continue;}
  if(/^(no|never|not)$|n't$/.test(w)){negate=3;continue;}
  const [p,n]=counts.map((c,i)=>((c.get(w)||0)+1)/totals[i]);
  if(vocab.has(w)&&Math.abs(Math.log(p/n))>0.35){
   score+=(negate?-1:1)*Math.log(p/n);
   negate=0;
  }else if(negate)negate--;
 }
 return Math.abs(score)<0.45?"Unclear":score>0?"Positive":"Negative";
};

// Combine clause predictions with requests for improvements.
module.exports=function classify(text){
 const clauses=text.toLowerCase()
  .replace(/\b(?:supervison|supervisoin)\b/g,"supervision")
  .replace(/\b(?:need(?:s|ed)?|could use|would like|should have)\s+(?:more|better|extra|clearer)\b/g,"; needs improvement ")
  .replace(/\b(?:not enough|lack of|too little)\b/g,"; insufficient ")
  .split(/[.!?;\n,]+|\b(?:but|although|however|yet|and|except)\b/);
 const labels=new Set();
 for(const part of clauses){
  if(/\b(?:needs improvement|insufficient|overcrowded|understaffed|too long|poor communication|no supervision|unclear instructions|no guidance|waste of time)\b/.test(part)){
   labels.add("Negative");continue;
  }
  const result=estimate(part.replace(/\b(?:smooth|efficiently|excellent|impressive|welcoming|enjoyable|well planned)\b/g,"great")
    .replace(/\b(?:unpleasant|unprofessional|disappointing|confused|disorganised|uncomfortable|unreliable)\b/g,"terrible"));
  if(result!=="Unclear")labels.add(result);
 }
 return labels.size===2?"Mixed":labels.values().next().value||"Unclear";
};
