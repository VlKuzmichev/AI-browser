import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
const pages=['index','models','agents','local-models','comparison','ratings','calculator','news','assistant'];
const files=[...pages.map(name=>name+'.html'),'app.js','server.js','package.json','styles.css','calculator.css'];
for(const name of files)await fs.access(path.join(root,name));
for(const name of ['js','css','data'])await fs.access(path.join(root,name));
await fs.mkdir(dist,{recursive:true});
for(const name of files)await fs.copyFile(path.join(root,name),path.join(dist,name));
for(const name of ['js','css','data'])await fs.cp(path.join(root,name),path.join(dist,name),{recursive:true,force:true});
console.log(`Сборка готова: ${pages.length} страниц, модули, стили и данные.`);
