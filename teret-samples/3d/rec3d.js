const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:576,height:1024}});
await p.goto('file://'+process.argv[2]+'?capture');await p.waitForFunction(()=>window.__ready);await p.waitForTimeout(2000);
const fps=12,dur=28.9;for(let i=0;i<Math.round(fps*dur);i++){await p.evaluate(t=>renderAt(t),i/fps+0.001);await p.screenshot({path:`fr/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:90});}
await b.close()})();
