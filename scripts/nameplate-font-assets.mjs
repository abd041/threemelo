import fs from 'node:fs/promises';
const families=['Abel','Abril Fatface','Acme','Alata','Aldrich','Alfa Slab One','Amatic SC','Amiri','Anton','Asul','Bangers','Barlow','Bebas Neue','Bree Serif','Cabin','Cormorant Garamond','DM Sans','Fjalla One','Josefin Sans','Lora','Montserrat','Nunito','Oswald','Pacifico','Playfair Display','Quicksand','Raleway','Rubik','Space Grotesk','Titillium Web','Ubuntu','Zilla Slab'];
const root='public/fonts/nameplate';await fs.mkdir(root,{recursive:true});const manifest=[];
for(const name of families){const id=name.toLowerCase().replaceAll(' ','');let files;
 for(const folder of ['ofl','ufl','apache']){const r=await fetch(`https://api.github.com/repos/google/fonts/contents/${folder}/${id}`);if(r.ok){files=await r.json();break;}}
 if(!files)throw Error(`No source: ${name}`);
 const font=files.find(f=>/Regular\.ttf$/.test(f.name))||files.find(f=>f.name.endsWith('.ttf')&&!/Italic/.test(f.name));const license=files.find(f=>/^(OFL|LICEN[CS]E)/.test(f.name));if(!font||!license)throw Error(`Missing font/license ${name}`);
 for(const [url,file] of [[font.download_url,`${id}.ttf`],[license.download_url,`${id}-LICENSE.txt`]]){const r=await fetch(url);if(!r.ok)throw Error(url);await fs.writeFile(`${root}/${file}`,Buffer.from(await r.arrayBuffer()));}
 manifest.push({id,name,file:`/fonts/nameplate/${id}.ttf`,license:`/fonts/nameplate/${id}-LICENSE.txt`,source:font.html_url});console.log(name);
}
await fs.writeFile('lib/nameplate/font-manifest.json',JSON.stringify(manifest,null,2)+'\n');
