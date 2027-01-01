import{parseCSV,numeric,mean,quantile,mae}from './csv.mjs';
const day=86400000;
export function readDemand(text){
 const rows=parseCSV(text,['date','units']);
 if(rows.length<28)throw Error('Provide at least 28 consecutive daily records.');
 const records=rows.map((r,i)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date))throw Error('Invalid ISO date, row '+(i+2));
  const d=new Date(r.date+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==r.date)throw Error('Invalid calendar date, row '+(i+2));
  return {date:r.date,units:numeric(r.units,'Units in row '+(i+2)),time:d.getTime()}
 }).sort((a,b)=>a.time-b.time);
 for(let i=1;i<records.length;i++)if(records[i].time-records[i-1].time!==day)throw Error('Dates must be consecutive and unique. Missing or duplicate day near '+records[i].date+'.');
 return records;
}
function feature(history,t){
 const h=history.slice(-7),d=new Date(t).getUTCDay(),theta=d*Math.PI*2/7;
 return [1,history.at(-1),mean(h),history.at(-7),Math.sin(theta),Math.cos(theta)];
}
export function examples(rows){return rows.slice(7).map((r,j)=>({date:r.date,x:feature(rows.slice(0,j+7).map(x=>x.units),r.time),y:r.units,baseline:mean(rows.slice(j,j+7).map(x=>x.units))}))}
function solve(a,b){a=a.map((r,i)=>[...r,b[i]]);const n=b.length;for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[p][i]))p=j;[a[p],a[i]]=[a[i],a[p]];if(Math.abs(a[i][i])<1e-10)throw Error('Matrix is singular.');let z=a[i][i];for(let j=i;j<=n;j++)a[i][j]/=z;for(let k=0;k<n;k++)if(k!==i){z=a[k][i];for(let j=i;j<=n;j++)a[k][j]-=z*a[i][j]}}return a.map(r=>r[n])}
export function fit(samples,lambda=1){
 if(samples.length<12||!Number.isFinite(lambda)||lambda<=0)throw Error('Insufficient training rows or invalid regularization.');
 const dims=6,centers=[0,...Array.from({length:5},(_,j)=>mean(samples.map(s=>s.x[j+1])))],scales=[1,...Array.from({length:5},(_,j)=>Math.sqrt(mean(samples.map(s=>(s.x[j+1]-centers[j+1])**2)))||1)];
 const transform=x=>x.map((v,i)=>(v-centers[i])/scales[i]);
 const xtx=Array.from({length:dims},()=>Array(dims).fill(0)),xty=Array(dims).fill(0);
 for(const s of samples){const z=transform(s.x);for(let i=0;i<dims;i++){xty[i]+=z[i]*s.y;for(let j=0;j<dims;j++)xtx[i][j]+=z[i]*z[j]}}
 for(let i=1;i<dims;i++)xtx[i][i]+=lambda;
 const weights=solve(xtx,xty);
 return {weights,centers,scales,predict:x=>Math.max(0,weights.reduce((sum,w,i)=>sum+w*transform(x)[i],0))}
}
export function analyze(rows){
 const samples=examples(rows),split=Math.floor(samples.length*.75),train=samples.slice(0,split),hold=samples.slice(split);
 const m=fit(train),actual=hold.map(s=>s.y),pred=hold.map(s=>m.predict(s.x)),errors=actual.map((v,i)=>Math.abs(v-pred[i])),baseline=hold.map(s=>s.baseline);
 const final=fit(samples),last=rows.at(-1),nextT=last.time+day,point=final.predict(feature(rows.map(r=>r.units),nextT)),radius=quantile(errors,.9);
 return {training:train.length,testing:hold.length,mae:mae(actual,pred),baselineMAE:mae(actual,baseline),radius,point,low:Math.max(0,point-radius),high:point+radius,nextDate:new Date(nextT).toISOString().slice(0,10),series:hold.map((s,i)=>({date:s.date,actual:s.y,pred:pred[i],base:baseline[i]})),weights:final.weights};
}
export function wholeUnitUpperBand(value){
 const nearest=Math.round(value),tolerance=Number.EPSILON*Math.max(1,Math.abs(value))*8;
 return Math.abs(value-nearest)<=tolerance?nearest:Math.ceil(value);
}
export function demoCSV(){
 let rows=['date,units'];for(let i=0;i<77;i++){const d=new Date(Date.UTC(2026,5,1+i)),dow=d.getUTCDay();let demand=Math.max(0,Math.round(22+0.12*i+[10,-4,-3,0,1,4,13][dow]+Math.sin(i*1.73)*3));rows.push(d.toISOString().slice(0,10)+','+demand)}return rows.join('\n')
}
