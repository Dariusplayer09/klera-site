/* The waves of the app's first screens: fifteen lines of ink in slow waves, some of which wind up into a symbol and
   unwind again. The arithmetic is the app's onboarding (docs/design/onboarding/prototype.html in the app's repo, which
   NeuraBoard/Onboarding follows); change it there first. Only the frame at the end is written for this page.

     <canvas data-waves></canvas>        the first screen: waves, and one symbol after the other
     <canvas data-wind="inf"></canvas>   one symbol: its lines come in loose and wind up as the visitor scrolls to it,
                                         and unwind again on the way back (the names are in FAT below)

   Both are as wide and high as the page's CSS makes them, on a see-through background. motion.js decides when to draw. */
(() => {
"use strict";
let ctx;   // the canvas being drawn on, with its width W and its scale K
const H=1024,M=96,BLUE='#3F7BD8',COP='#DB7236',GOLD='#E9B11E';
let W=1366,K=1;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=x=>{x=cl(x);return x*x*x*(x*(6*x-15)+10)},mix=(a,b,t)=>a+(b-a)*t;
const rnd=n=>{const s=Math.sin(n*127.1+31.7)*43758.5453;return s-Math.floor(s)},noise=(x,s)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return mix(rnd(i+s*57),rnd(i+1+s*57),u)*2-1};
function resample(p,n){let L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const T=L[L.length-1]||1,o=[];let j=0;for(let k=0;k<n;k++){const d=T*k/(n-1);while(j<p.length-2&&L[j+1]<d)j++;const f=cl((d-L[j])/((L[j+1]-L[j])||1));o.push([mix(p[j][0],p[j+1][0],f),mix(p[j][1],p[j+1][1],f)])}o.len=T;return o}
function smooth(p,k=6){if(p.length<3)return p;const o=[];for(let i=0;i<p.length-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)];for(let j=0;j<k;j++){const t=j/k,t2=t*t,t3=t2*t;o.push([0,1].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(3*b[q]-a[q]-3*c[q]+d[q])*t3)))}}o.push(p[p.length-1]);return o}
const G=(a,w)=>Math.exp(-a*a/(w*w));
// ---------- the wave
const TOUR=[0,1,3,2,4],sw=[1,0,0,0,0],shift=0;let P=[],pad=0;
function height(x,z,t){let h=0;const c=.27;t*=.45;x+=shift;
if(sw[0]>.002)h+=sw[0]*(.27*G(x-c-.035*Math.sin(t*.23),.135)*G(z-.52-.12*Math.sin(t*.31),.34)*(.86+.14*Math.sin(t*.5))+.05*Math.sin(x*7-z*5-t*.55)*cl(x*1.6)+.016*Math.sin(x*15+z*4+t*.7));
if(sw[1]>.002){const o=.16*Math.sin(t*.27);h+=sw[1]*(.19*G((x-c-o)+(z-.5)*.34,.075)*(.75+.25*Math.sin(z*4+t*.6))+.19*G((x-c+o)-(z-.5)*.34,.075)*(.75+.25*Math.sin(z*4-t*.6+2))+.018*Math.sin(x*9+z*6-t*.6))}
if(sw[2]>.002)h+=sw[2]*(.085*Math.sin(x*8.5+z*3.4-t*.62)+.06*Math.sin(x*5-z*6+t*.45)+.05);
if(sw[3]>.002)h+=sw[3]*(.2*G(x-c+.1-.03*Math.sin(t*.3),.09)*G(z-.4-.1*Math.sin(t*.4),.3)+.15*G(x-c-.12-.03*Math.cos(t*.34),.075)*G(z-.66+.1*Math.sin(t*.37),.27)+.022*Math.sin(x*11-t*.7+z*5));
if(sw[4]>.002){const s=.5+.5*Math.sin(x*7.5+z*2.6-t*.5);h+=sw[4]*(.17*s*s*s+.012*Math.sin(x*17+t*.6))}
return h}
// The symbol floats: slowly up and down, and the waves under it give way a little.
const float=t=>Math.sin(t*1.25)+.18*Math.sin(t*2.1+1),N=15;
function build(t,sink){const give=pad*(20+7*float(t));P=[];for(let i=0;i<N;i++){const z=i/(N-1),row=[],y0=mix(H*(.205+.40*Math.pow(z,1.12)),H*(.487+.122*z),sink),d=(.62+.55*z)*H*(1-.72*sink);
for(let j=0;j<=M;j++){const x=j/M*1.06-.03;row.push([x*W,y0-height(x,z,t)*d+give*G(x-.5,.15)*(1-.6*z)+noise(x*26,i)*1.2])}P.push(row)}}
function ribbon(p,wf){const a=[],b=[];for(let j=0;j<p.length;j++){const q=p[Math.max(0,j-1)],r=p[Math.min(p.length-1,j+1)];let dx=r[0]-q[0],dy=r[1]-q[1],l=Math.hypot(dx,dy)||1,w=wf(j/(p.length-1))/2;a.push([p[j][0]-dy/l*w,p[j][1]+dx/l*w]);b.push([p[j][0]+dy/l*w,p[j][1]-dx/l*w])}
ctx.beginPath();ctx.moveTo(a[0][0],a[0][1]);for(const q of a)ctx.lineTo(q[0],q[1]);for(let j=b.length-1;j>=0;j--)ctx.lineTo(b[j][0],b[j][1]);ctx.closePath();ctx.fill()}
function tint(t){const o=.06*Math.sin(t*.17),g=ctx.createLinearGradient(0,H*.25,W,H*.5);g.addColorStop(0,BLUE);g.addColorStop(cl(.3+o),'#4E7FD0');g.addColorStop(cl(.47+o),COP);g.addColorStop(cl(.74+o),GOLD);g.addColorStop(1,COP);return g}
// ---------- the symbols, about -1 to 1
const arc=(cx,cy,rx,ry,a,b,rot=0,n=40)=>Array.from({length:n},(_,i)=>{const t=mix(a,b,i/(n-1)),x=rx*Math.cos(t),y=ry*Math.sin(t);return[cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)]}),PI=Math.PI;
const HUE={b:['#173F8C','#3F7BD8','#A9CBFF'],c:['#8F3810','#DB7236','#FFC49C'],g:['#A87200','#EDB41F','#FFE88F']};
const M2=192,PIv=2*PI,ring=(rx,ry,rot=0)=>arc(0,0,rx,ry,0,PIv,rot,M2+1),line=(f,n=M2)=>Array.from({length:n+1},(_,i)=>f(i/n));
const orbit=(rot,h)=>({o:1,h,r:.46,p:ring(1.14,.4,rot),z:j=>Math.sin(j/M2*PIv)});
const helix=(sg,h)=>({h,r:.62,fn:t=>line(u=>[.6*sg*Math.sin(u*PI*3+t*.7),mix(-1.02,1.02,u)]),z:(j,t)=>sg*Math.cos(j/M2*PI*3+t*.7)});
const bobY=t=>.42+.1*Math.sin(t*1.7);
const FAT={
pi:{h:'g',s:[{p:[[-.4,-.62],[-.4,0],[-.45,.52],[-.6,.92]]},{p:[[.36,-.62],[.36,.05],[.42,.5],[.6,.76],[.88,.74]]},{p:[[-1,-.4],[-.86,-.6],[-.55,-.68],[0,-.68],[.5,-.68],[1,-.68]]}]},
int:{h:'b',s:[{p:[[-.62,.66],[-.52,.93],[-.24,.95],[-.08,.68],[0,0],[.08,-.68],[.24,-.95],[.52,-.93],[.62,-.66]]}]},
inf:{h:'c',s:[{o:1,p:line(u=>{const t=u*PIv,k=1/(1+Math.sin(t)**2);return[1.28*Math.cos(t)*k,1.62*Math.sin(t)*Math.cos(t)*k]})}]},
sum:{h:'b',s:[{f:1,p:[[.74,-.56],[.72,-.86],[-.68,-.86],[.12,0],[-.7,.86],[.74,.86],[.78,.54]]}]},
root:{h:'g',s:[{f:1,p:[[-1.05,.2],[-.68,.02],[-.28,.86],[.16,-.84],[1.08,-.84]]}]},
theta:{h:'c',s:[{r:.8,p:[[-.5,0],[.5,0]],f:1},{o:1,p:ring(.64,.98,.08)}]},
delta:{h:'b',s:[{o:1,f:1,p:[[0,.78],[.95,.78],[0,-.88],[-.95,.78],[0,.78]]}]},
sq:{h:'g',s:[{p:[[.44,-.36],[.26,-.46],[.06,-.24],[-.3,.3],[-.62,.78],[-.82,.9],[-1,.8]]},{p:[[-.98,-.26],[-.82,-.44],[-.6,-.34],[-.36,.14],[-.1,.72],[.1,.9],[.34,.76]]},{r:.6,f:1,p:[...arc(.8,-.79,.19,.19,PI*1.08,PI*2.14,0,18),[.62,-.4],[1.04,-.4]]}]},
atom:{h:'b',stem:1,s:[orbit(0,'b'),orbit(PI/3,'g'),orbit(-PI/3,'b')],b:[{h:'c',r:.29,at:()=>[0,0,0]},...[0,1,2].map(i=>({h:'c',r:.13,at:t=>{const a=t*(.9+i*.13)+i*2.1,rot=[0,PI/3,-PI/3][i],x=1.14*Math.cos(a),y=.4*Math.sin(a);return[x*Math.cos(rot)-y*Math.sin(rot),x*Math.sin(rot)+y*Math.cos(rot),Math.sin(a)+.3]}}))]},
dna:{h:'b',stem:1,s:[helix(1,'b'),helix(-1,'c'),...[.07,.2,.33,.46,.59,.72,.85,.96].map(u=>({h:'g',r:.32,few:1,z:()=>-.05,fn:t=>{const x=.6*Math.sin(u*PI*3+t*.7),y=mix(-1.02,1.02,u);return line(v=>[mix(-x,x,v),y])}}))]},
flask:{h:'b',stem:1,liquid:1,s:[{r:.72,f:1,p:[[-.28,-.9],[-.28,-.34],[-.84,.7],[-.72,.9],[.72,.9],[.84,.7],[.28,-.34],[.28,-.9]]},{r:.72,f:1,p:[[-.5,-.94],[.5,-.94]]}],b:[0,1,2,3].map(i=>({h:'g',r:.1-.012*i,at:t=>{const f=(t*.13+i/4)%1;return[(.28-.2*f)*Math.sin(t*.9+i*2.4),mix(.66,-.62,f),-2,Math.min(1,f*7,(1-f)*5)]}}))},
h2o:{h:'g',stem:1,s:[{r:.75,f:1,p:[[0,-.25],[-.82,.5]]},{r:.75,f:1,p:[[0,-.25],[.82,.5]]}],b:[{h:'c',r:.52,at:()=>[0,-.3,3]},{h:'b',r:.34,at:t=>[-.86,.54+.03*Math.sin(t*1.7),3]},{h:'b',r:.34,at:t=>[.86,.54+.03*Math.sin(t*1.7+1),3]}]},
spring:{h:'b',stem:1,s:[{r:.8,f:1,h:'g',p:[[-.72,-.98],[.72,-.98]],z:()=>-3},{r:.5,z:j=>Math.sin(j/M2*PI*7),fn:t=>line(u=>[.5*Math.cos(u*PI*7),mix(-.84,bobY(t)-.12,u)+.11*Math.sin(u*PI*7)])}],b:[{h:'c',r:.36,at:t=>[0,bobY(t)+.12,5]}]},
code:{h:'b',stem:1,s:[{r:.88,f:1,p:[[-.46,-.62],[-1.14,0],[-.46,.62]]},{r:.88,f:1,h:'g',p:[[.22,-.9],[-.22,.9]]},{r:.88,f:1,p:[[.46,-.62],[1.14,0],[.46,.62]]}]},
gear:{h:'c',stem:1,s:[...Array.from({length:8},(_,i)=>{const w=i*PI/4,x=Math.cos(w),y=Math.sin(w);return{few:1,h:'c',r:.95,cap:.25,f:1,spin:.22,z:()=>-1,p:[[.66*x,.66*y],[1.08*x,1.08*y]]}}),{o:1,r:1.05,z:()=>1,spin:.22,p:ring(.62,.62)}],b:[{h:'g',r:.2,at:()=>[0,0,3]}]},
up:{h:'g',stem:1,s:[{f:1,p:[[-1.08,.72],[-.44,.02],[.06,.34],[.94,-.7]]},{f:1,h:'c',p:[[.28,-.8],[1.02,-.78],[1,-.04]]}]}};
const ORDER=['pi','atom','dna','inf','flask','int','code','gear','sum','h2o','root','spring','theta','up','delta','sq'];
const TH=.14*1.12;
const blendCache={};function blend(a,b,x){x=Math.round(cl(x)*24)/24;const key=a+b+x;return blendCache[key]||(blendCache[key]='#'+[1,3,5].map(i=>Math.round(mix(parseInt(a.substr(i,2),16),parseInt(b.substr(i,2),16),x)).toString(16).padStart(2,'0')).join(''))}
const vary=h=>[blend(h[1],h[0],.42),h[1],blend(h[1],h[2],.4)];
function base(s){return s.raw||(s.raw=(()=>{const raw=resample(s.f?s.p:smooth(s.p,8),M2+1),R=TH*(s.r||1),sg=Math.min(M2/3.1,Math.max(.6,R*(s.f?1:.25)/(raw.len/M2))),w=Math.ceil(sg*3),p=[];
for(let j=0;j<=M2;j++){let x=0,y=0,a=0;for(let k=-w;k<=w;k++){const g=Math.exp(-k*k/(2*sg*sg)),u=j+k;let q;if(s.o)q=raw[((u%M2)+M2)%M2];else if(u<0)q=[2*raw[0][0]-raw[-u][0],2*raw[0][1]-raw[-u][1]];else if(u>M2)q=[2*raw[M2][0]-raw[2*M2-u][0],2*raw[M2][1]-raw[2*M2-u][1]];else q=raw[u];x+=q[0]*g;y+=q[1]*g;a+=g}p.push([x/a,y/a])}return p})())}
// A ball of the same lines, turning.
function ball(x,y,r,h,t,lw,bare){if(r<1.5)return;const T=vary(h),N=r>34?15:r>16?12:7,n=r>16?14:8;if(!bare){ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=.9;ctx.fillStyle='#000';ctx.beginPath();ctx.arc(x,y,r+3,0,7);ctx.fill();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
const thin=Math.min(lw,r*.16);for(const front of [0,1]){ctx.globalAlpha=front?1:.38;ctx.lineWidth=front?thin:thin*.6;for(let g=0;g<3;g++){ctx.strokeStyle=T[g];ctx.beginPath();for(let k=g;k<N;k+=3){let was=null;for(let i=0;i<=n;i++){const v=mix(-PI/2,PI/2,i/n),a=PIv*k/N+v*1.1+t*.6,X=Math.cos(v)*Math.sin(a),Y=Math.sin(v),f=Math.cos(a)>0?1:0,q=[x+r*(X*.9-Y*.436),y+r*(X*.436+Y*.9),f];if(was&&(f==front||was[2]==front)){ctx.moveTo(was[0],was[1]);ctx.lineTo(q[0],q[1])}was=q}}ctx.stroke()}}
ctx.globalAlpha=1;ctx.strokeStyle=T[1];ctx.lineWidth=thin;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke()}
function symbol(c,t,col,w,F=FAT[ORDER[c.i%ORDER.length]],box={r:H*.165,x:W*.5,y:H*.254}){const ink=true,{r,x:cx,y:cy}=box,lw=(ink?2.9:2.2)*r/172,A=.28*Math.sin(t*.55),ca=Math.cos(A),sa=Math.sin(A)*.15,bob=float(t)*.062*r,put=q=>[cx+q[0]*r*ca,cy+q[1]*r+q[0]*r*sa+bob],jobs=[],n=P.length,grow=ss(cl((c.m-.6)/.4));ctx.lineCap=ctx.lineJoin='round';
F.s.forEach((s,q)=>{const R=TH*r*(s.r||1),hue=HUE[s.h||F.h],T=F.stem?vary(hue):[HUE.b[1],HUE.c[1],HUE.g[1]],per=s.cap?4:s.few?2:(s.r||1)<.55?4:5,N=per*3;let raw=s.fn?s.fn(t):base(s);const part=s.cap||s.few;if(part){if(grow<.03)return;const o=s.cap?raw[0]:[(raw[0][0]+raw[M2][0])/2,(raw[0][1]+raw[M2][1])/2];raw=raw.map(p=>[mix(o[0],p[0],grow),mix(o[1],p[1],grow)])}if(s.spin){const a=t*s.spin,x=Math.cos(a),y=Math.sin(a);raw=raw.map(p=>[p[0]*x-p[1]*y,p[0]*y+p[1]*x])}
const p=raw.map(put),acc=[0],nn=[],e=[],rad=[];for(let j=1;j<=M2;j++)acc.push(acc[j-1]+Math.hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]));const L=acc[M2];if(L<6)return;
for(let j=0;j<=M2;j++){let a=p[Math.max(0,j-1)],b=p[Math.min(M2,j+1)];if(s.o&&(j==0||j==M2)){a=p[M2-1];b=p[1]}const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;nn.push([-dy/l,dx/l]);e.push(part?1:ss(cl(c.m*1.6-j/M2*.5-Math.min(q,3)*.03)));const z=R*(s.cap||1),d=s.o?1e9:Math.min(acc[j],L-acc[j]);rad.push(R*(d>=z?1:Math.sqrt(Math.max(0,1-(1-d/z)**2))))}
const turns=Math.max(1,Math.round(L/(R*(s.cap?40:s.few?14:10)))),ph=j=>PIv*turns*acc[j]/L-t*.6,strand=[];
for(let k=0;k<N;k++){const row=P[Math.round(mix(n*.08,n*.92,Math.abs(2*k/N-1)))]||P[n-1],a=[];for(let i=0;i<=M;i++){const j=i*2,x=ph(j)+PIv*k/N,o=Math.sin(x)*rad[j];a.push([mix(row[i][0],p[j][0]+nn[j][0]*o,e[j]),mix(row[i][1],p[j][1]+nn[j][1]*o,e[j]),Math.cos(x)>0?1:0])}strand.push(a)}
const end=ss(cl((e[M2]-.7)/.3)),C=s.few?M:6;for(let a=0;a<M;a+=C){const b=Math.min(M,a+C),mid=a+b,E=e[mid],low=Math.min(e[a*2],e[b*2]),hue1=ss(cl(E/.4)),tail=mix(Math.min(1,Math.pow((M-mid/2)/(M*.5),.8)),1,end);jobs.push([s.z?s.z(mid,t):q+mid/M2*.9,()=>{
if(low>.97){ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=.88*ss((low-.97)/.03);ctx.fillStyle='#000';ctx.beginPath();const o=j=>rad[j]+Math.min(3.5,rad[j]*.4);for(let j=a*2;j<=b*2;j+=2)ctx.lineTo(p[j][0]+nn[j][0]*o(j),p[j][1]+nn[j][1]*o(j));for(let j=b*2;j>=a*2;j-=2)ctx.lineTo(p[j][0]-nn[j][0]*o(j),p[j][1]-nn[j][1]*o(j));ctx.fill();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
for(const front of [0,1])for(let g=0;g<3;g++){ctx.beginPath();for(let i=0;i<per;i++){const l=strand[g*per+i],from=Math.max(0,a-1),to=Math.min(M,b+1);let on=0;for(let j=from+1;j<=to;j++){const u=l[j-1],v=l[j];if(front?u[2]||v[2]:!(u[2]&&v[2])){if(!on)ctx.moveTo(u[0],u[1]);ctx.lineTo(v[0],v[1]);on=1}else on=0}}
ctx.lineWidth=Math.max(.4,lw*(front?1:mix(1,.58,E))*tail*mix(.7,1,E));const al=(front?1:mix(1,.4,E))*mix(ss(c.m*5),1,E)*(part?grow:1);if(hue1<1&&!part){ctx.strokeStyle=col;ctx.globalAlpha=al*(1-hue1)*.8;ctx.stroke()}if(hue1>0){ctx.strokeStyle=T[g];ctx.globalAlpha=al*hue1;ctx.stroke()}}ctx.globalAlpha=1}])}});
if(F.liquid&&grow>.01)jobs.push([-3,()=>{const T=vary(HUE.c);ctx.lineWidth=lw;for(let i=0;i<7;i++){const y=.22+i*.087,u=ss(cl(grow*2-i*.14)),h=(.28+(y+.34)*.5385-.15)*u;if(h<.02)continue;ctx.strokeStyle=T[i%3];ctx.globalAlpha=mix(1,.6,i/6);ctx.beginPath();for(let k=0;k<=20;k++){const x=mix(-h,h,k/20);ctx.lineTo(...put([x,y+.04*(1-i/7)*Math.sin(x*7+t*1.8+i*.5)]))}ctx.stroke()}ctx.globalAlpha=1}]);
for(const o of F.b||[]){const a=o.at(t),k=put(a);jobs.push([a[2],()=>ball(k[0],k[1],o.r*r*grow*(a[3]??1),HUE[o.h],t,lw,a[3]!=null)])}
jobs.sort((a,b)=>a[0]-b[0]);for(const j of jobs)j[1]()}
// ---------- one frame
const REST=2.6,FORM=3.6,HOLD=7,LEAVE=3.4,CY=REST+FORM+HOLD+LEAVE;
function cyc(t){const a=t/CY,i=Math.floor(a),f=(a-i)*CY;return{i,m:f<REST?0:f<REST+FORM?(f-REST)/FORM:f<REST+FORM+HOLD?1:Math.max(0,1-(f-REST-FORM-HOLD)/LEAVE)}}
function paint(t){
  const a=t/26,i=Math.floor(a),u=ss((a-i-.35)/.65);sw.fill(0);sw[TOUR[i%5]]+=1-u;sw[TOUR[(i+1)%5]]+=u;
  ctx.setTransform(K,0,0,K,0,0);ctx.clearRect(0,0,W,H);
  const c=cyc(t),sink=ss(c.m);pad=sink;build(t,mix(.76,.84,sink));
  const col=tint(t),flow=t*.12;
  for(let i=0;i<N;i++){const row=P[i],z=i/(N-1),gold=i==Math.round(N*.62);
    ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=1;ctx.beginPath();ctx.moveTo(row[0][0],row[0][1]);for(const q of row)ctx.lineTo(q[0],q[1]);ctx.lineTo(W*1.1,H);ctx.lineTo(-W*.1,H);ctx.closePath();ctx.fill();
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.5+.5*z;ctx.fillStyle=gold?GOLD:col;
    ribbon(row,u=>5.2*(gold?1.25:1)*(.62+.55*z)*(.34+.95*Math.pow(.5+.5*noise(u*5-flow*2+i*3.3,i),1.1)))}
  ctx.globalAlpha=1;if(c.m>0)symbol(c,t,col,5.2);
  // Clear paper under the words.
  ctx.globalCompositeOperation='destination-out';const g=ctx.createLinearGradient(0,H*.52,0,H*.65);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,1)');ctx.fillStyle=g;ctx.fillRect(0,H*.52,W,H);ctx.globalCompositeOperation='source-over'}
const {add}=window.KleraMotion;
for(const cv of document.querySelectorAll("[data-waves]")){const c=cv.getContext("2d");let w,k;
  add(cv,{start:REST+.4,rest:REST+FORM+1,   // the first symbol is already on its way
    size(cw,ch,dots){w=H*cw/ch;k=Math.min(ch/H*dots,Math.sqrt(2.6e6/(w*H)));cv.width=Math.round(w*k);cv.height=Math.round(H*k)},
    draw(now){ctx=c;W=w;K=k;paint(now)}})}
for(const cv of document.querySelectorAll("[data-wind]")){const c=cv.getContext("2d"),F=FAT[cv.dataset.wind],at=Number(cv.dataset.at||.5);let w,k,m=0;
  add(cv,{rest:4,slow:()=>m>.995,
    size(cw,ch,dots){w=H*cw/ch;k=ch/H*dots;cv.width=Math.round(w*k);cv.height=Math.round(H*k)},
    draw(now,dt){const b=cv.getBoundingClientRect(),to=dt>1?1:cl((innerHeight*1.02-b.top-b.height*.3)/(innerHeight*.44));m=dt>1?1:m+(to-m)*Math.min(1,dt*4.5);
      ctx=c;W=w;K=k;ctx.setTransform(K,0,0,K,0,0);ctx.clearRect(0,0,W,H);if(m<.004)return;
      sw.fill(0);sw[2]=1;pad=0;build(now,.55);symbol({i:0,m},now,tint(now),5.2,F,{r:H*.33,x:W*at,y:H*.5})}})}
})();
