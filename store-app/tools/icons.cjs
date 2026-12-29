// Erzeugt App-Icons, Startbild und Play-Store-Bild aus ../assets/icon.svg: node tools/icons.cjs "$PWD" (braucht Playwright)
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch(),p=await b.newPage();const R=process.argv[2]+'/',svg=fs.readFileSync(R+'../assets/icon.svg','utf8').replace(/<metadata>[\s\S]*<\/metadata>/,'');
const fg=svg.replace(/<rect width="1024" height="1024" rx="0" fill="url[^>]*\/>/g,'');if(fg===svg)throw 1;
const html=fs.readFileSync(R+'../index.html','utf8'),mark=html.match(/const MARK='(<svg[\s\S]*?<\/svg>)'/)[1];
const font=fs.readFileSync(R+'../fonts/fredoka-latin-600-normal.woff2').toString('base64');
const shot=async(body,s,out,alpha,css='')=>{await p.setViewportSize({width:s,height:s});await p.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:${s}px;height:${s}px;overflow:hidden;${css}}svg{display:block}</style>${body}`);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:R+out,omitBackground:!!alpha})};
await shot(svg,1024,'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
await shot(svg,512,'store/icon-512.png');
const res='android/app/src/main/res/';
for(const [d,k] of [['mdpi',1],['hdpi',1.5],['xhdpi',2],['xxhdpi',3],['xxxhdpi',4]]){await shot(fg,108*k,res+`mipmap-${d}/ic_launcher_foreground.png`,1);
 await shot(`<div style="width:100%;height:100%;border-radius:22%;overflow:hidden">${svg}</div>`,48*k,res+`mipmap-${d}/ic_launcher.png`,1);await shot(`<div style="width:100%;height:100%;border-radius:50%;overflow:hidden">${svg}</div>`,48*k,res+`mipmap-${d}/ic_launcher_round.png`,1)}
const big=mark.replace('width="22" height="22"','width="240" height="240"');
await shot(`<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;color:#F2F3F5;font:110px F">${big}DAYEZO<div style="font-size:44px;color:#9AA0A8">Dein Alltag. Einfach gelöst.</div></div>`,2732,'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png',0,'background:#121315');
await p.setViewportSize({width:1024,height:500});await p.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})}*{margin:0}body{background:linear-gradient(120deg,#5CA57C,#2E8B57 55%,#28784B);color:#fff;font-family:F;display:flex;align-items:center;gap:30px;height:500px;overflow:hidden}</style><div style="width:400px;flex:none;margin-left:10px">${fg}</div><div><div style="font-size:64px">DAYEZO Garten</div><div style="font-size:32px;margin-top:12px;line-height:1.3">Weder zu viel noch<br>zu wenig giessen</div></div>`);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:R+'store/feature-1024x500.png'});
await b.close()})()
