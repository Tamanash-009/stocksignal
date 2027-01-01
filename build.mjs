import {mkdir,copyFile} from 'node:fs/promises';
const files=['index.html','style.css','app.mjs','model.mjs','csv.mjs','icon.svg','icon-192.png','icon-512.png','manifest.webmanifest','sw.js'];
await mkdir('dist',{recursive:true});
for(const f of files)await copyFile(f,'dist/'+f);
console.log('Static deploy build:',files.length,'assets');
