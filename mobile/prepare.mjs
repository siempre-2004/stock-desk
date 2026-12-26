// Copy the public application only. Do not copy tools, Actions, local dev files or credentials.
import {readFile, writeFile, mkdir, readdir, copyFile, rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join,extname} from 'node:path';
const here=dirname(fileURLToPath(import.meta.url)), root=join(here,'..'),out=join(here,'www');
const directories=['lite','learn','brief','atlas','tear','market','kit','stock','pulse','calendar','sim','scan','chains','capital','models','book','radar','tape','pocket','lab','lab/data','data'];
const extensions=new Set(['.css','.js','.html','.json','.bin','.svg','.png','.webmanifest','.webp']);
await rm(out,{recursive:true,force:true});
for(const key of ['',...directories]){
  await mkdir(join(out,key),{recursive:true});
  const entries=await readdir(join(root,key),{withFileTypes:true});
  for(const e of entries){
    if(!e.isFile()||!extensions.has(extname(e.name))||['pwa.js','sw.js','offline.html','manifest.webmanifest'].includes(e.name))continue;
    const src=join(root,key,e.name),dst=join(out,key,e.name);
    if(e.name.endsWith('.html')){
      const html=(await readFile(src,'utf8')).replace(/<link rel="manifest"[^>]*>/g,'')
        .replace(/<script defer src="[^"]+pwa\.js[^"]*"><\/script>/g,'')
        .replace(/<button id="installDesk".*?<\/button>/g,'')
        .replace('</head>','<script defer src="'+(key?'../':'')+'mobile-feed.js"></script></head>');
      await writeFile(dst,html);
    }else await copyFile(src,dst);
  }
}
await copyFile(join(here,'mobile-feed.js'),join(out,'mobile-feed.js'));
// The feed adapter must execute before defer scripts fetch their snapshots.
for(const path of ['',...directories.filter(p=>p!=='data'&&p!=='lab/data')]){
  const file=join(out,path,'index.html');
  const html=await readFile(file,'utf8');
  const adapter=html.match(/<script defer src="[^"]*mobile-feed.js"><\/script>/)[0];
  await writeFile(file,html.replace(adapter,'').replace('<head>','<head>'+adapter));
}
