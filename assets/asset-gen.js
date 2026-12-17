// required dependencies `opentype.js@1` `@fontsource/figtree`
const opentype=require('opentype.js'),fs=require('fs');
const b=fs.readFileSync(__dirname+'/node_modules/@fontsource/figtree/files/figtree-latin-600-normal.woff');
const font=opentype.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
// component props
const S={text:'Doruk Aysor',fontSize:150,ls:-0.05,sw:1.3,dash:12,gap:2,reach:200,soft:0.7,specks:15,speed:1,introDur:2};
const W=1000,H=240,DELAY=0.15,SWEEP=2*Math.PI/0.45,FADE=0.5;
const T=DELAY+S.introDur+SWEEP+FADE;
const clamp=v=>Math.min(1,Math.max(0,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const appr=(c,t,dt,s)=>c+(t-c)*(1-Math.exp(-dt/s));
const noise=(...v)=>{let h=2166136261;for(const x of v){h=Math.imul(h^(x|0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15}return(h>>>0)/4294967296};
const f=v=>+v.toFixed(1);
// layout
function layout(size){const k=size/font.unitsPerEm;let pen=0,prev=null;const g=[];
 [...S.text].forEach(ch=>{const gl=font.charToGlyph(ch);if(prev)pen+=font.getKerningValue(prev,gl)*k;
  if(ch.trim()){const p=gl.getPath(pen,0,size),bb=p.getBoundingBox();g.push({ch,gl,pen,bb})}
  pen+=gl.advanceWidth*k+S.ls*size;prev=gl});
 return{g,l:Math.min(...g.map(a=>a.bb.x1)),r:Math.max(...g.map(a=>a.bb.x2)),t:Math.min(...g.map(a=>a.bb.y1)),b:Math.max(...g.map(a=>a.bb.y2))}}
let m=layout(S.fontSize);
const size=S.fontSize*Math.min(1,W*0.9/(m.r-m.l),H*0.66/(m.b-m.t));m=layout(size);
const x0=(W-(m.r-m.l))/2-m.l,base=(H-(m.b-m.t))/2-m.t;
const glyphs=m.g.map(a=>({ch:a.ch,d:a.gl.getPath(x0+a.pen,base,size).toPathData(2),box:{x1:x0+a.bb.x1,y1:base+a.bb.y1,x2:x0+a.bb.x2,y2:base+a.bb.y2}}));
const V={left:x0+m.l,right:x0+m.r,top:base+m.t,bottom:base+m.b};
const asc=c=>base+font.charToGlyph(c).getPath(0,0,size).getBoundingBox().y1;
const xh=asc('x'),cap=asc('H'),ascd=asc('d'),desc=base+font.charToGlyph('p').getPath(0,0,size).getBoundingBox().y2;
const lines=[[base,'baseline'],[xh,'x-height'],[cap,'cap height'],...(cap-ascd>Math.max(11,size*0.06)?[[ascd,'ascender']]:[]),[desc,'descender']];
const bands=[[xh,base,1,0],[cap,xh,1,1],[Math.min(V.top,cap)-2,cap,1,2],[base,Math.max(V.bottom,base)+2,0,1]].filter(a=>a[1]-a[0]>0.5);
// simulate
const frames=[];const lens={x:0,y:0},fr={x1:0,y1:0,x2:0,y2:0,a:0,i:-1};
let clock=0,pulse=0,presence=0,placed=false,intro=0;const dt=1/60,FPS=20;
for(let n=0;n<=Math.round(T*60);n++){
 intro+=dt;pulse+=dt;const p=clamp((intro-DELAY)/S.introDur),active=p>=1;
 if(active){clock+=dt*S.speed;const tx=V.left+(V.right-V.left)*(0.5-0.5*Math.cos(clock*0.45)),ty=V.top+(V.bottom-V.top)*(0.45+0.1*Math.sin(clock*0.8));
  if(!placed){lens.x=tx;lens.y=ty}lens.x=appr(lens.x,tx,dt,0.22);lens.y=appr(lens.y,ty,dt,0.22)}
 placed=active;presence=appr(presence,active?1:0,dt,0.16);
 let focus=-1;if(active){let best=1e9;glyphs.forEach((g,i)=>{const d=lens.x<g.box.x1?g.box.x1-lens.x:lens.x>g.box.x2?lens.x-g.box.x2:0;if(d<best){best=d;focus=i}});if(best>=28)focus=-1}
 if(focus>=0){const q=glyphs[focus].box,t=[q.x1-6,q.y1-6,q.x2+6,q.y2+6];if(fr.i<0||fr.a<0.02)[fr.x1,fr.y1,fr.x2,fr.y2]=t;
  ['x1','y1','x2','y2'].forEach((k,j)=>fr[k]=appr(fr[k],t[j],dt,0.08));fr.i=focus}
 fr.a=appr(fr.a,focus>=0?1:0,dt,0.1);
 if(n%(60/FPS)===0)frames.push({time:n*dt,p,pulse,presence,lx:lens.x,ly:lens.y,...fr});
}
// SMIL helpers
function anim(attr,fn,mode='linear'){const v=frames.map(x=>String(fn(x))),t=frames.map(x=>Math.min(1,x.time/T));const K=[],Vv=[];
 for(let i=0;i<v.length;i++){const keep=i===0||i===v.length-1||(mode==='discrete'?v[i]!==v[i-1]:v[i]!==v[i-1]||v[i]!==v[i+1]);if(keep){K.push(+t[i].toFixed(5));Vv.push(v[i])}}
 if(mode!=='discrete')K[K.length-1]=1;
 if(new Set(Vv).size===1)return'';
 return`<animate attributeName="${attr}" dur="${T.toFixed(3)}s" repeatCount="indefinite" calcMode="${mode}" keyTimes="${K.join(';')}" values="${Vv.join(';')}"/>`}
const rect=(attrs,dyn,mode)=>{const first=frames.find(x=>x.presence>0.99&&x.a>0.9);let s='<rect';for(const k in attrs)s+=` ${k}="${attrs[k]}"`;for(const k in dyn)s+=` ${k}="${dyn[k](first)}"`;s+='>';for(const k in dyn)s+=anim(k,dyn[k],mode);return s+'</rect>'};
function build(ink){
 let defs='',body='';
 const R=S.reach,inner=1-S.soft;
 const stops=c=>{let s=`<stop offset="0" stop-color="${c}"/>`;for(let i=0;i<=8;i++){const t=i/8;s+=`<stop offset="${(inner+(1-inner)*t).toFixed(4)}" stop-color="${c}" stop-opacity="${(1-t*t*(3-2*t)).toFixed(4)}"/>`}return s};
 defs+=`<radialGradient id="gk">${stops('#000')}</radialGradient><radialGradient id="gw">${stops('#fff')}</radialGradient>`;
 const mask=(id,c)=>`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${c}</mask>`;
 const full=`<rect width="${W}" height="${H}" fill="#fff"/>`;
 const circle=(g,op)=>`<circle cx="-999" cy="-999" r="${R}" fill="url(#${g})"${op?' opacity="0"':''}>${anim('cx',x=>f(x.lx))}${anim('cy',x=>f(x.ly))}${op?anim('opacity',x=>x.presence.toFixed(3)):''}</circle>`;
 defs+=mask('hole',full+circle('gk',true))+mask('spot',circle('gw',false));
 defs+=mask('outside',full+glyphs.map(g=>`<path d="${g.d}"/>`).join(''));
 const dashes=g=>`<path d="${g.d}" fill="none" stroke="${ink}" stroke-width="${S.sw*2}" stroke-dasharray="${S.dash} ${S.gap}" stroke-linejoin="round"/>`;
 // fill (intro bands, then erased under the lens)
 let fill='',outline='';
 glyphs.forEach((g,i)=>{const lead=i/(glyphs.length-1);
  const br=bands.map(([y0,y1,up,order])=>{const amt=x=>smooth(0.3*order,0.3*order+0.4,clamp((x.p-0.24-0.28*lead)/0.48)),h=x=>f((y1-y0)*amt(x)),y=x=>f(up?y1-(y1-y0)*amt(x):y0);
    return fill_=>`<rect x="0" width="${W}" y="${f(y0)}" height="${f(y1-y0)}" fill="${fill_}">${anim('y',y)}${anim('height',h)}</rect>`});
  defs+=`<clipPath id="c${i}">${br.map(r=>r('#000')).join('')}</clipPath>`+mask('o'+i,full+br.map(r=>r('#000')).join(''));
  fill+=`<path d="${g.d}" fill="${ink}" clip-path="url(#c${i})"/>`;
  const op=x=>x.p>=0.72+0.28*lead?0:smooth(0.08+0.2*lead,0.22+0.2*lead,x.p).toFixed(3);
  outline+=`<g mask="url(#o${i})"><g opacity="0">${anim('opacity',op)}${dashes(g)}</g></g>`});
 // metric guide lines
 const pad=Math.max(12,size*0.12),lx1=Math.round(V.left-pad),lx2=Math.round(V.right+pad),room=W-lx2>60;
 let guides='';
 lines.forEach(([y,label],k)=>{const gr=x=>smooth(0.02+0.04*k,0.2+0.04*k,x.p),al=x=>x.p>=1?0:(1-smooth(0.84,1,x.p))*(gr(x)>0.001?1:0),end=x=>f(lx1+(lx2-lx1)*gr(x));
  const yy=Math.round(y)+0.5;
  guides+=`<g opacity="0">${anim('opacity',x=>al(x).toFixed(3))}<line x1="${lx1}" y1="${yy}" x2="${lx1}" y2="${yy}" stroke="${ink}" stroke-opacity=".4">${anim('x2',end)}</line><rect x="${lx1-1}" y="${yy-1.5}" width="3" height="3" fill="${ink}" opacity=".9"/><rect x="${lx1}" y="${yy-1.5}" width="3" height="3" fill="${ink}" opacity=".9">${anim('x',x=>f(end(x)-1))}</rect><text x="${room?lx2+8:lx1-8}" y="${yy+3}" text-anchor="${room?'start':'end'}" fill="${ink}" opacity="0">${label}${anim('opacity',x=>(0.62*smooth(0.7,1,gr(x))).toFixed(3))}</text></g>`});
 body+=`<g>${guides}</g>`;
 body+=`<g mask="url(#hole)">${fill}</g><g mask="url(#outside)">${outline}<g opacity="0">${anim('opacity',x=>x.presence.toFixed(3))}<g mask="url(#spot)">${glyphs.map(dashes).join('')}</g></g></g>`;
 // selection frame
 let sel=rect({fill:'none',stroke:ink,'stroke-opacity':.5},{x:x=>f(x.x1),y:x=>f(x.y1),width:x=>f(x.x2-x.x1),height:x=>f(x.y2-x.y1)});
 for(const [a,c] of [['x1','y1'],['x2','y1'],['x2','y2'],['x1','y2']])sel+=rect({width:5,height:5,fill:ink,'fill-opacity':.95},{x:x=>f(x[a]-2),y:x=>f(x[c]-2)});
 // specks
 const per=(x,dist)=>{const w=x.x2-x.x1,h=x.y2-x.y1,P=2*(w+h)||1;let d=((dist%P)+P)%P;if(d<w)return[x.x1+d,x.y1,0,-1];d-=w;if(d<h)return[x.x2,x.y1+d,1,0];d-=h;if(d<w)return[x.x2-d,x.y2,0,1];d-=w;return[x.x1,x.y2-d,-1,0]};
 for(let k=0;k<S.specks;k++){const speck=x=>{const seed=x.i+1,period=0.5+noise(seed,k,11)*1.2,t=x.pulse/period+noise(seed,k,17),cy=Math.floor(t),life=t-cy;
   const w=x.x2-x.x1,h=x.y2-x.y1,[px,py,nx,ny]=per(x,noise(seed,k,cy)*2*(w+h)),pick=noise(seed,k,cy,2),s=pick<.46?2:pick<.7?3:pick<.84?5:pick<.94?8:11,big=s>=8,out=(big?9:4)+Math.floor(noise(seed,k,cy,1)*5)*3;
   const X=x.x1+Math.round((px+nx*out-x.x1)/3)*3,Y=x.y1+Math.round((py+ny*out-x.y1)/3)*3,tone=noise(seed,k,cy,3),blink=life<.06||(life>.32&&life<.36)?.35:1;
   return{x:Math.round(X-s/2),y:Math.round(Y-s/2),s,a:life>.7||x.i<0?0:(big?.3+.4*tone:.3+.6*tone)*blink,hollow:tone<.26||(big&&tone<.78)}};
  sel+=rect({stroke:ink,fill:ink},{x:x=>speck(x).x,y:x=>speck(x).y,width:x=>speck(x).s,height:x=>speck(x).s,'fill-opacity':x=>speck(x).hollow?0:speck(x).a.toFixed(2),'stroke-opacity':x=>speck(x).hollow?speck(x).a.toFixed(2):0},'discrete')}
 for(let j=0;j<2;j++)for(let i=0;i<4;i++){const s=i?2:3,pt=x=>per(x,(x.pulse*0.42*S.speed+j*0.5)*2*(x.x2-x.x1+x.y2-x.y1)-i*6);
  sel+=rect({width:s,height:s,fill:ink,'fill-opacity':[.95,.55,.32,.16][i]},{x:x=>f(pt(x)[0]-s/2),y:x=>f(pt(x)[1]-s/2)})}
 glyphs.forEach((g,i)=>{sel+=`<g opacity="0">${anim('opacity',x=>x.i===i?0.62:0,'discrete')}<text fill="${ink}" x="0" y="0">${g.ch}&#160;&#160;${Math.round(g.box.x2-g.box.x1)} × ${Math.round(g.box.y2-g.box.y1)}<animateTransform attributeName="transform" type="translate" dur="${T.toFixed(3)}s" repeatCount="indefinite" keyTimes="${frames.map((x,n)=>n===frames.length-1?1:(x.time/T).toFixed(5)).join(';')}" values="${frames.map(x=>Math.round(x.x1)+' '+(Math.round(x.y1)-9)).join(';')}"/></text></g>`});
 body+=`<g opacity="0">${anim('opacity',x=>x.a.toFixed(3))}${sel}</g>`;
 const fade=x=>(1-smooth(T-FADE,T-0.05,x.time)).toFixed(3);
 return`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${S.text}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="10"><defs>${defs}</defs><g>${anim('opacity',fade)}${body}</g></svg>`}
fs.writeFileSync(__dirname+'/out/name-dark.svg',build('#ffffff'));
fs.writeFileSync(__dirname+'/out/name-light.svg',build('#000000'));
console.log('loop',T.toFixed(2),'size',size.toFixed(1),fs.statSync(__dirname+'/out/name-dark.svg').size);
