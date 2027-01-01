export function parseCSV(text, required) {
 if(typeof text !== 'string' || text.length>2_000_000) throw Error('CSV must be at most 2 MB.');
 let all=[],row=[],cell='',quoted=false,afterQuote=false;
 for(let i=0;i<text.length;i++){let c=text[i];
   if(quoted){ if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;afterQuote=true}}else cell+=c;continue }
   if(afterQuote && c!==',' && c!=='\n' && c!=='\r') throw Error('Unexpected character after a quoted cell.');
   if(c==='"'){if(cell.length)throw Error('Invalid quote inside cell.');quoted=true;afterQuote=false}
   else if(c===','){row.push(cell);cell='';afterQuote=false}
   else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);all.push(row);cell='';row=[];afterQuote=false}
   else cell+=c
 }
 if(quoted)throw Error('Unclosed quoted cell.');
 row.push(cell);all.push(row);
 all=all.filter(r=>r.some(c=>c.trim()!==''));
 if(!all.length)throw Error('Empty CSV.');
 const headers=all.shift().map(c=>c.replace(/^\uFEFF/,'').trim().toLowerCase());
 if(new Set(headers).size!==headers.length)throw Error('Duplicate column name.');
 if(required.some(c=>!headers.includes(c)))throw Error('Missing columns: '+required.filter(c=>!headers.includes(c)).join(', '));
 if(all.length>3000) throw Error('Max 3,000 rows.');
 return all.map((r,i)=>{if(r.length!==headers.length)throw Error('Row '+(i+2)+' has the wrong column count.');return Object.fromEntries(headers.map((h,j)=>[h,r[j].trim()]))});
}
export function numeric(s,label,max=1e7){if(s===''||s===undefined||!Number.isFinite(Number(s))||Number(s)<0||Number(s)>max)throw Error(label+' must be a nonnegative number ≤ '+max);return Number(s)}
export const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
export const quantile=(a,q)=>{let b=[...a].sort((x,y)=>x-y);return b[Math.max(0,Math.ceil(q*b.length)-1)]};
export const mae=(a,b)=>mean(a.map((x,i)=>Math.abs(x-b[i])));
