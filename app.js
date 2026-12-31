const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const phone=matchMedia('(max-width:720px)'),panel=$('#panel');
const col=s=>s>=75?'#a4133c':s>=60?'#d1452b':s>=45?'#e8702a':'#f2c14e';
const USGS='https://basemap.nationalmap.gov/arcgis/rest/services/',opt={maxNativeZoom:16,maxZoom:18,crossOrigin:true,attribution:'USGS, © OpenStreetMap contributors'};
const topo=L.tileLayer(USGS+'USGSTopo/MapServer/tile/{z}/{y}/{x}',opt),photo=L.tileLayer(USGS+'USGSImageryTopo/MapServer/tile/{z}/{y}/{x}',opt);
const map=L.map('map',{layers:[topo],preferCanvas:true}).setView(DATA.center,10);
const heat=L.layerGroup(DATA.heat.map(([s,p])=>L.polyline(p,{color:col(s),weight:4,opacity:.85,interactive:false}))).addTo(map);
L.control.layers({'Topo map':topo,'Aerial photo':photo},{'Road scores':heat},{collapsed:phone.matches}).addTo(map);
const key=L.control({position:'bottomright'});key.onAdd=()=>{const d=L.DomUtil.create('div','key');d.innerHTML='View score<i></i><span><span>30</span><span>75+</span></span>';return d};key.addTo(map);
const pins=L.layerGroup().addTo(map),fan=L.layerGroup().addTo(map),meLayer=L.layerGroup().addTo(map);
let tab='spots',sel=-1,me=null,watch=null,near=false,only=false,follow=false;

const NOTE={spots:'The best places to stop. Pick one to see which directions open up.',drives:'Stretches of road where the views keep coming.',winter:'Scores here ignore trees, which block these views in the lidar scans. Some may open up once leaves drop, or where trees have been cut.'};
const dir=h=>['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8];
const miles=d=>map.distance(me,[d.lat,d.lon])/1609.34;
const inView=d=>{const b=visible();return d.segs?d.segs.some(s=>s.some(p=>b.contains(p))):b.contains([d.lat,d.lon])};
const covered=()=>phone.matches?panel.offsetHeight:0;           // part of the map hidden by the sheet
const visible=()=>{const s=map.getSize();return L.latLngBounds(map.containerPointToLatLng([0,0]),map.containerPointToLatLng([s.x,Math.max(40,s.y-covered())]))};
function say(t){$('#msg').hidden=!t;$('#msg').textContent=t||''}

function links(d,h){return `<div class="links"><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lon}">Directions</a><a target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${d.lat},${d.lon}${h==null?'':'&heading='+(h>180?h-360:h)}">Street View</a></div>`}
function draw(){
 document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t==tab));
 $('#near').setAttribute('aria-pressed',near);$('#only').setAttribute('aria-pressed',only);$('#note').textContent=NOTE[tab];
 let a=DATA[tab].map((d,i)=>[d,i]);if(only)a=a.filter(([d,i])=>i==sel||inView(d));
 if(near&&me)a.sort((p,q)=>miles(p[0])-miles(q[0]));
 $('#count').textContent=a.length;
 $('#list').innerHTML=a.map(([d,i])=>{const m=me&&miles(d),on=i==sel;
  const what=tab=='drives'?`near ${esc(d.near)}<br>${d.mi} mi of views, best point ${d.best}`:`near ${esc(d.near)}, looks ${dir(d.head)}<br>sees about ${d.mi} mi, ${d.width}° wide, ${d.drop>=0?d.drop+' ft down':-d.drop+' ft up'}<br>tree data from ${d.yr}`;
  return `<li class="${on?'on':''}"><button class="row" data-i="${i}" aria-current="${on}"><b>${d.score}</b><span><strong>${esc(d.road)}</strong><small>${what}</small></span><em>${me?(m<10?m.toFixed(1):Math.round(m))+' mi':''}</em></button>${on?links(d,tab=='drives'?null:d.head):''}</li>`}).join('')||'<li><p id="none" style="padding:0 18px">Nothing here. Zoom out or turn off “On the map”.</p></li>';
}
function drawPins(){pins.clearLayers();if(tab=='drives')return;
 DATA[tab].forEach((d,i)=>L.circleMarker([d.lat,d.lon],{radius:i==sel?11:(d.score>=75?7:4)+(map.getZoom()>=11&&phone.matches?2:0),color:'#fff',weight:2,fillColor:tab=='winter'?'#33658a':col(d.score),fillOpacity:1}).on('click',()=>pick(i)).addTo(pins))}
function dest(d,a,km){const r=a*Math.PI/180;return[d.lat+km*Math.cos(r)/111.2,d.lon+km*Math.sin(r)/(111.2*Math.cos(d.lat*Math.PI/180))]}
function sheet(low){panel.classList.toggle('low',low);panel.classList.toggle('picked',low&&sel>=0);$('#grip').setAttribute('aria-expanded',!low);
 document.documentElement.style.setProperty('--sheet',phone.matches?(low?'200px':'54dvh'):'0px')}
function pick(i){sel=i;follow=false;fan.clearLayers();const d=DATA[tab][i];sheet(phone.matches);
 const pad=phone.matches?215:0;
 if(tab=='drives'){const g=L.featureGroup(d.segs.map(s=>L.polyline(s,{color:'#111',weight:9,opacity:.55,interactive:false}))).addTo(fan);map.fitBounds(g.getBounds(),{paddingTopLeft:[40,60],paddingBottomRight:[40,40+pad],maxZoom:14})}
 else{d.rays.forEach((k,a)=>{if(k>=5)L.polygon([[d.lat,d.lon],dest(d,a-.5,k),dest(d,a+.5,k)],{stroke:false,fillColor:'#c2410c',fillOpacity:.28,interactive:false}).addTo(fan)});
  const z=Math.max(12,Math.min(map.getZoom(),14)),p=map.project([d.lat,d.lon],z).add([0,pad/2]);map.setView(map.unproject(p,z),z)}
 draw();drawPins();const r=$(`.row[data-i="${i}"]`);if(r)r.scrollIntoView({block:'nearest'})}

// location
const reach=DATA.radius*1609.34;
function locate(then){
 if(!navigator.geolocation){say('This browser can’t share your location.');return}
 const first=!me;if(me&&then)then();if(watch!=null)return;
 say('Finding you…');
 watch=navigator.geolocation.watchPosition(p=>{const was=me;me=[p.coords.latitude,p.coords.longitude];
  meLayer.clearLayers();L.circle(me,{radius:p.coords.accuracy,stroke:false,fillColor:'#1769d2',fillOpacity:.15,interactive:false}).addTo(meLayer);L.circleMarker(me,{radius:8,color:'#fff',weight:3,fillColor:'#1769d2',fillOpacity:1,interactive:false}).addTo(meLayer);
  const out=map.distance(me,DATA.center)-reach;
  if(!was){say(out>0?`You’re ${Math.round(out/1609.34)} miles outside the mapped area.`:'');if(then)then();draw()}
  else{if(follow)centre();if(map.distance(was,me)>150||!draw.at||map.distance(draw.at,me)>150){draw.at=me;const y=$('#scroll').scrollTop;draw();$('#scroll').scrollTop=y}}
 },e=>{const denied=e.code==1;if(denied||!me){navigator.geolocation.clearWatch(watch);watch=null;near=false;follow=false;draw();say(denied?'Location is off for this page. Turn it on in your phone’s settings, then try again.':'Couldn’t get your location. Try again in a moment.')}},{enableHighAccuracy:true,maximumAge:15000,timeout:20000})}
function centre(){const z=Math.max(map.getZoom(),12),p=map.project(me,z).add([0,covered()/2]);map.setView(map.unproject(p,z),z)}
const loc=L.control({position:'topright'});loc.onAdd=()=>{const b=L.DomUtil.create('button','locate');b.setAttribute('aria-label','Show where I am');b.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>';L.DomEvent.disableClickPropagation(b);b.onclick=()=>locate(()=>{follow=true;centre()});return b};loc.addTo(map);
map.on('dragstart',()=>follow=false);

$('#list').onclick=e=>{const b=e.target.closest('.row');if(b)pick(+b.dataset.i)};
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;sel=-1;fan.clearLayers();sheet(false);$('#scroll').scrollTop=0;draw();drawPins()});
$('#near').onclick=()=>{if(near){near=false;draw();return}locate(()=>{near=true;$('#scroll').scrollTop=0;draw()})};
$('#only').onclick=()=>{only=!only;draw()};
$('#grip').onclick=()=>sheet(!panel.classList.contains('low'));
let y0=null;panel.addEventListener('touchstart',e=>{y0=e.target.closest('#scroll')&&!panel.classList.contains('low')?null:e.touches[0].clientY},{passive:true});
panel.addEventListener('touchend',e=>{if(y0==null)return;const d=e.changedTouches[0].clientY-y0;y0=null;if(d>40)sheet(true);if(d<-40)sheet(false)},{passive:true});
map.on('moveend',()=>{if(only)draw()});map.on('zoomend',drawPins);
phone.addEventListener('change',()=>{sheet(false);map.invalidateSize();drawPins()});

// offline: the page itself is kept by sw.js; this keeps the topo map too
const DEEP=13,saved=()=>{try{return localStorage.saved=='1'}catch{return false}},btn=$('#save');
function tiles(){const out=[],R=DATA.radius*1.609+3,[la,lo]=DATA.center,b=[dest({lat:la,lon:lo},315,R*1.415),dest({lat:la,lon:lo},135,R*1.415)];
 for(let z=8;z<=DEEP;z++){const p=map.project(b[0],z).divideBy(256).floor(),q=map.project(b[1],z).divideBy(256).floor();for(let x=p.x;x<=q.x;x++)for(let y=p.y;y<=q.y;y++)out.push(`${USGS}USGSTopo/MapServer/tile/${z}/${y}/${x}`)}return out}
if(!('caches'in window)||!('serviceWorker'in navigator))btn.parentNode.querySelectorAll('#save,#save+p').forEach(e=>e.hidden=true);
else navigator.serviceWorker.register('sw.js');
if(saved())btn.textContent='Map saved. Save again';
btn.onclick=async()=>{btn.disabled=true;const T=tiles(),c=await caches.open('tiles-v1');let n=0,bad=0;navigator.storage?.persist?.();
 const work=async()=>{for(let u;u=T.pop();){try{if(!await c.match(u)){const r=await fetch(u);if(!r.ok)throw 0;await c.put(u,r)}}catch{bad++}n++;btn.textContent=`Saving… ${Math.round(100*n/(n+T.length))}%`}};
 await Promise.all([1,2,3,4,5,6].map(work));btn.disabled=false;
 if(bad){btn.textContent=`${bad} map pieces failed. Try again`}else{try{localStorage.saved='1'}catch{}btn.textContent='Map saved for offline'}};
// with no signal, stretch the saved map instead of showing blanks when zoomed in
function depth(n){if(topo.options.maxNativeZoom!=n){topo.options.maxNativeZoom=n;topo.redraw()}}
topo.on('tileerror',e=>{if(saved()&&e.coords.z>DEEP)depth(DEEP)});addEventListener('online',()=>depth(16));if(!navigator.onLine&&saved())depth(DEEP);

sheet(false);draw();drawPins();
if(phone.matches)map.setView(map.unproject(map.project(DATA.center,9).add([0,covered()/2]),9),9,{animate:false});
