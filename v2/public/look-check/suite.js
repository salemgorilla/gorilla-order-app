// Walks every customer screen in the frame and measures it. Scratch only.
(()=>{
const W=()=>f.contentWindow;
const rgb=s=>{const m=s.match(/[\d.]+/g);if(!m)return null;const a=m.map(Number);if(s.startsWith('color(srgb'))return[a[0]*255,a[1]*255,a[2]*255,a[3]??1];return[a[0],a[1],a[2],a[3]??1]};
const lum=c=>{const l=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*l[0]+.7152*l[1]+.0722*l[2]};
const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
const ratio=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)};
const vis=e=>{const r=e.getBoundingClientRect(),c=W().getComputedStyle(e);return r.width>1&&r.height>1&&c.visibility!='hidden'&&+c.opacity>.05&&!e.closest('[aria-hidden="true"],.sr-only,svg,iframe')};
function bg(e){let stack=[],op=1;for(let n=e;n;n=n.parentElement){const c=W().getComputedStyle(n);if(c.backgroundImage!='none'&&!/season-band/.test(c.backgroundImage)&&n!==doc().body&&n!==doc().documentElement&&!n.matches('.site-header'))return null;const b=rgb(c.backgroundColor);if(b&&b[3]>0){stack.push(b);if(b[3]==1)break}}
 let out=[255,255,255,1];for(const b of stack.reverse())out=over(b,out);return out}
window.audit=name=>{const d=doc(),bad=new Map(),tap=new Map(),small=new Map();
 const tw=d.createTreeWalker(d.body,4);let n;
 while(n=tw.nextNode()){const t=n.textContent.trim();const e=n.parentElement;if(!t||!e||/^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(e.tagName)||!vis(e)||e.closest('vercel-live-feedback'))continue;
  const c=W().getComputedStyle(e),b=bg(e);const size=parseFloat(c.fontSize),w=+c.fontWeight;if(size<13.9)small.set(t.slice(0,24),size);
  if(!b||e.closest('[disabled],[aria-disabled="true"]'))continue;let col=rgb(c.color);let o=1;for(let p=e;p;p=p.parentElement)o*=+W().getComputedStyle(p).opacity;col=over([col[0],col[1],col[2],col[3]*o],b);
  const r=ratio(col,b),need=size>=24||(size>=18.66&&w>=700)?3:4.5;if(r<need-.005)bad.set(t.slice(0,26)+' '+r.toFixed(2)+' '+b.slice(0,3).map(Math.round),1)}
 for(const e of d.querySelectorAll('button,a,input:not([type=hidden]),select,summary,textarea')){if(!vis(e)||e.closest('vercel-live-feedback'))continue;const h=(e.closest('label')||e).getBoundingClientRect().height;if(h<43.5){const inline=e.tagName=='A'&&e.parentElement.textContent.trim().length>e.textContent.trim().length+12;if(!inline)tap.set((e.textContent.trim()||e.getAttribute('aria-label')||e.type||'').slice(0,22)+' '+Math.round(h),1)}}
 const de=d.documentElement,wide=de.scrollWidth-de.clientWidth;
 const main=d.body.innerText;const pr=[...main.matchAll(/\$\s?([\d,]+(?:\.\d+)?)/g)].map(m=>(+m[1].replace(/,/g,'')).toFixed(2));const u=[...new Set(pr)].sort((a,b)=>a-b);
 let h=2166136261;for(const c of u.join('|'))h=Math.imul(h^c.charCodeAt(0),16777619);
 (window.P=window.P||{})[name]=u;
 const names=(main.match(/gorilla\s?labs|gorilla\s+salem/gi)||[]).length;
 log(name.padEnd(20),(h>>>0).toString(16).padStart(8,'0'),u.length,wide>1?'WIDE+'+wide:'',names?'OLDNAME '+names:'',bad.size?'CONTRAST '+[...bad.keys()].slice(0,8).join(' ; '):'',tap.size?'TAP '+[...tap.keys()].slice(0,8).join(' ; '):'',small.size?'SMALL '+[...small].slice(0,5).join(' ; '):'')};
window.step=async n=>{const b=[...doc().querySelectorAll('nav[aria-label="Quote steps"] button')].find(e=>e.textContent.includes(n));if(!b){log('no step',n);return}b.click();await sleep(450)};
window.art=async()=>{const i=doc().querySelector('input[type=file]');if(!i){log('no file input');return}const c=document.createElement('canvas');c.width=c.height=900;const x=c.getContext('2d');x.fillStyle='#c027dd';x.beginPath();x.arc(450,450,380,0,7);x.fill();x.fillStyle='#f4ee04';x.fillRect(250,400,400,100);const bl=await new Promise(r=>c.toBlob(r));const dt=new (W().DataTransfer)();dt.items.add(new (W().File)([await bl.arrayBuffer()],'sample-art.png',{type:'image/png'}));i.files=dt.files;i.dispatchEvent(new (W().Event)('change',{bubbles:true}));await sleep(1200)};
window.date=async()=>{const i=doc().querySelector('input[type=date]');if(i){const d=new Date(Date.now()+30*864e5).toISOString().slice(0,10);await type('input[type=date]',d)}else log('no date')};
window.contact=async()=>{const i=[...doc().querySelectorAll('input[id*=ame],input[name*=ame]')].find(e=>e.offsetParent);if(!i){log('no name');return}i.id=i.id||'nm';await type('#'+CSS.escape(i.id),'Sample Customer');await type('input[type=email]','sample@example.com')};
window.stub=(extra={})=>setReply(u=>/\/api\/quote/.test(u)?{success:true,message:'Quote received by Gorilla Printing.',quoteNumber:'GS-20270101-SAMPLE',receivedAt:new Date().toISOString(),quote:{},notification:{sent:true},printavo:{created:true},checkout:{ready:true,payUrl:'https://example.com/pay'},...extra}:/order-status/.test(u)?{ok:true,quoteNumber:'GS-20270101-SAMPLE',label:'Printing',detail:"Your order is on press. We'll email you when it's ready.",stage:'production',step:3,totalSteps:4,complete:false}:null);
window.submit=async()=>{await press(/^\s*Request quote/i,'button');await sleep(1600)};
window.suite=async(T,parts='all')=>{const q='theme='+T,on=p=>parts=='all'||parts.includes(p);stub();
 if(on('a')){await go('/?'+q);audit('front');await step('02');audit('stickers 2');await date();await step('03');await art();audit('stickers 3');await step('04');await contact();audit('stickers 4');await step('05');audit('stickers 5');const n=sent.length;await submit();audit('stickers done');log('orders caught',sent.slice(n).filter(s=>/api\/quote/.test(s.u)).length)}
 if(on('b'))for(const s of['signs','banners','posters','apparel','paper']){await go('/?start='+s+'&'+q);await sleep(s=='apparel'?1500:300);await step('02');await date();audit(s+' 2');await step('03');audit(s+' 3');await step('05');audit(s+' 5')}
 if(on('c'))for(const u of['/deals','/track','/unsubscribe','/handoff/sample','/dropoff','/kiosk','/kiosk/pro','/go','/get-a-quote']){await go(u+'?'+q);const sk=doc().querySelector('#skip');if(sk){audit(u+' intro');sk.click();await sleep(500)}audit(u);if(u=='/track'){await type('input#track-number','GS-20270101-SAMPLE');await type('input[type=email]','sample@example.com');doc().querySelector('form').requestSubmit();await sleep(700);audit('/track result')}if(u=='/kiosk'){await press(/Custom Stickers/,'button');await step('02');audit('/kiosk 2')}}
};
})();
// Named shots, for pictures: the same script on the old look and the new one.
window.shot=async(n,T='default')=>{stub();const q='theme='+T,flow=async to=>{await go('/?'+q);if(to<2)return;await step('02');if(to<3)return;await date();await step('03');await art();if(to<4)return;await step('04');await contact();if(to<5)return;await step('05');if(to<6)return;await submit()};
 if(n=='front')await flow(1);else if(n=='step')await flow(2);else if(n=='artwork')await flow(3);else if(n=='contact')await flow(4);else if(n=='review')await flow(5);else if(n=='pay')await flow(6);
 else if(n=='track'){await go('/track?'+q);await type('input#track-number','GS-20270101-SAMPLE');await type('input[type=email]','sample@example.com');doc().querySelector('form').requestSubmit();await sleep(800)}
 else if(/^(signs|banners|posters|apparel|paper)$/.test(n)){await go('/?start='+n+'&'+q);await sleep(900);await step('02')}
 else if(n=='go'||n=='get-a-quote'){await go('/'+n);doc().querySelector('#skip')?.click();await sleep(700)}
 else if(n=='intro')await go('/go');
 else await go('/'+n+'?'+q);
 doc().activeElement?.blur();};
window.at=async(sel,off=0)=>{const e=doc().querySelector(sel);W2=f.contentWindow;if(e)W2.scrollTo(0,e.getBoundingClientRect().top+W2.scrollY-off);await sleep(300)};
window.gallery=async(list,w,h)=>{f.style.display='none';out.style.display='none';document.body.style.cssText='margin:0;background:#888;white-space:nowrap';for(const x of list){const[n,T='default',extra='']=x.split('|');const i=document.createElement('iframe');i.style.cssText=`width:${w}px;height:${h}px;border:0;margin-right:10px;vertical-align:top`;i.src=`/look-check?quiet=1&w=${w}&h=${h}&wait=600&u=/unsubscribe#`+encodeURIComponent(`await shot('${n}','${T}');${extra}`);document.body.append(i)}};
