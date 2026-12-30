// Offline fixture renderer. No network assets or browser profile required.
const { chromium } = require("playwright-core");
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { execFileSync } = require("node:child_process");
const { join } = require("node:path");

function draw(t) {
  const c = document.querySelector("canvas"), g = c.getContext("2d");
  const rect = (x,y,w,h,color) => { g.fillStyle = color; g.fillRect(x,y,w,h); };
  const line = (x,y,u,v,color,width=1) => {
    g.beginPath(); g.moveTo(x,y); g.lineTo(u,v); g.strokeStyle=color; g.lineWidth=width; g.stroke();
  };
  const sky = g.createLinearGradient(0,0,0,365);
  sky.addColorStop(0,"#070d24"); sky.addColorStop(.65,"#2c577e"); sky.addColorStop(1,"#e36378");
  rect(0,0,960,540,sky);
  const glow = g.createRadialGradient(640,158,70,640,158,235);
  glow.addColorStop(0,"#ff97a999"); glow.addColorStop(1,"#fe5e7000");
  rect(0,0,960,368,glow);
  g.fillStyle="#ff8597"; g.beginPath(); g.arc(640,158,87,0,2*Math.PI); g.fill();
  for (let z=1;z<=3;z++) for (let n=-2;n<55;n++) {
    const x = n*26-t*z*2, y = 306-115*Math.sin(n*47+z)**2+z*13;
    rect(x,y,25,370-y,["","#5b4869","#252945","#0c142b"][z]);
    line(x+6,y,x+6,y-(n%7)*5,"#242341");
    for(let j=0;j<9 && y+j*9<354;j++)
      if(Math.sin(n*77+j*z)>.25) rect(x+4,y+6+j*9,12,2,j%3?"#f7979966":"#8cdeff88");
  }
  // A shrine gate silhouetted against the moon.
  for(const x of [541,739]) {
    rect(x,135,17,237,"#120d20"); rect(x+15,135,2,223,"#e74b61");
  }
  rect(513,177,269,11,"#160e23"); rect(637,137,21,44,"#1d1326");
  g.beginPath();g.moveTo(458,114);g.quadraticCurveTo(644,158,835,114);
  g.lineTo(808,141);g.quadraticCurveTo(654,170,484,141);g.fillStyle="#120d20";g.fill();
  for(let y=368;y<540;y+=2) {
    const wave= Math.sin(y*2+t*4)*(y-366)*.13;
    g.drawImage(c,0,366-(y-368)*1.55,960,2,wave,y,960,2);
  }
  rect(0,368,960,172,"#05122880");
  for(let i=0;i<48;i++) {
    const age=(t+i*.71)%1, y=374+(i*53)%159;
    g.beginPath();g.ellipse((i*317)%962,y,age*26,age*3,0,0,Math.PI*2);
    g.strokeStyle="rgba(181,225,255,"+(1-age)*.38+")";g.stroke();
  }
  g.save(); g.translate(273,468);g.rotate(.21);
  const rise=Math.max(0,Math.min(1,(t-3)/2));
  g.translate(0,(1-rise)**2*510);
  const steel=g.createLinearGradient(-10,0,11,0);
  ["#c4eafa","#56739c","#172139","#fafbff"].forEach((v,i)=>steel.addColorStop(i/3,v));
  g.fillStyle=steel;g.beginPath();g.moveTo(-9,-260);g.lineTo(10,-260);g.lineTo(7,0);g.lineTo(-9,18);g.fill();
  rect(-11,-399,22,137,"#0c0d1b");
  for(let i=0;i<12;i++) {
    line(-10,-397+i*11,10,-386+i*11,"#9c294d",4);
    line(10,-397+i*11,-10,-386+i*11,"#eb506e",3);
  }
  rect(-14,-405,28,9,"#ffd29c");rect(-47,-270,94,10,"#100e1e");rect(-47,-261,94,3,"#ffc079");
  const glint=(t-5)*60-245;
  if(glint>-245 && glint<0) {
    g.shadowBlur=18; g.shadowColor="#8beaff";line(-23,glint,34,glint-12,"#fff",2);
  }
  g.restore();
  for(let i=0;i<380;i++) {
    const speed=385+(i%6)*76, y=(i*161+t*speed)%600-30;
    const x=(i*173+1200-t*speed*.19)%1100;
    line(x,y,x-4,y+21,"#c1efff44",.7);
  }
  if(t<3 || t>=12) {
    g.globalAlpha=t<3?Math.min(1,(3-t)*2):Math.min(1,t-12);
    rect(0,0,960,540,"#03091abc");g.textAlign="center";
    g.fillStyle="#ff8196";g.font="bold 20px Arial";g.fillText(t<3?"NEON RONIN   /   02":"ANIWHERE ORIGINAL",480,232);
    g.fillStyle="#fff";g.font="italic 900 55px Arial";g.fillText(t<3?"A BLADE IN THE RAIN":"NEON RONIN",480,303);
    g.globalAlpha=1;
  }
  return c.toDataURL("image/jpeg",.94).split(",")[1];
}

(async () => {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || "msedge"});
  try {
    const page = await browser.newPage();
    await page.setContent('<canvas width="960" height="540"></canvas>');
    const frames = "apps/web/out/rain";
    mkdirSync(frames,{recursive:true});
    for(let i=0;i<450;i++) {
      const bytes=await page.evaluate(draw,i/30);
      writeFileSync(join(frames,String(i).padStart(3,"0")+".jpg"),Buffer.from(bytes,"base64"));
    }
    execFileSync(process.execPath,["tools/package-promo.mjs","rain"],{stdio:"inherit"});
    for (const name of ["neon-ronin","blade-in-rain"]) {
      const sheet=await page.evaluate(async data=>{
        const v=document.createElement("video"), c=document.createElement("canvas");
        c.width=800;c.height=270;
        v.muted=true;
        v.src="data:video/mp4;base64,"+data;
        await new Promise((resolve,reject)=>{ v.onloadedmetadata=resolve; v.onerror=()=>reject(Error("Decode failed")); });
        for(let i=0;i<15;i++) {
          await new Promise(resolve=>{v.onseeked=resolve;v.currentTime=i+.5;});
          c.getContext("2d").drawImage(v,i%5*160,Math.floor(i/5)*90,160,90);
        }
        return c.toDataURL("image/jpeg",.9).split(",")[1];
      },readFileSync("infra/fixtures/"+name+".mp4").toString("base64"));
      writeFileSync("infra/"+name+".jpg",Buffer.from(sheet,"base64"));
    }
  } finally { await browser.close(); }
})();
