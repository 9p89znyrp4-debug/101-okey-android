// Node.js 18+ · No packages or network access needed.
const fs=require('node:fs');
const path=require('node:path');
const read=(name,format='utf8')=>fs.readFileSync(path.join(__dirname,'../app/src/main/assets',name),format);
const data=(name,mime)=>'data:'+mime+';base64,'+read(name,'base64');
const css=read('style.css').replace(/url\(["']?([a-z]+\.(ttf|webp))["']?\)/g,(_,file,type)=>
  'url('+data(file,type==='ttf'?'font/ttf':'image/webp')+')');
const source=read('index.html').replace('mark.webp',()=>data('mark.webp','image/webp'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>'<script>'+read(name)+'</script>');
fs.writeFileSync(process.argv[2]||'OKEY-Furkan.html',source);
