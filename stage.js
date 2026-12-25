'use strict';

// Small software 3D renderer. Only the visible dice animate, never the roll logic.
const DiceStage = (() => {
  const pi = Math.PI, tau = 2 * pi, {sin, cos, hypot} = Math;
  const add = (a,b) => a.map((x,i) => x+b[i]);
  const sub = (a,b) => a.map((x,i) => x-b[i]);
  const mul = (a,k) => a.map(x => x*k);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
  const norm = v => mul(v,1/hypot(...v));
  const mean = vs => mul(vs.reduce(add),1/vs.length);
  const transform = (m,v) => m.map(a => dot(a,v));
  const range = n => Array.from({length:n},(_,i)=>i);

  // Group coplanar triangles of a convex hull into ordered, outward-facing polygons.
  function hull(vertices) {
    const faces = new Map();
    vertices.forEach((a,i) => {
      for(let j=i+1;j<vertices.length;j++) for(let k=j+1;k<vertices.length;k++) {
        let n = norm(cross(sub(vertices[j],a),sub(vertices[k],a)));
        if (dot(n,a)<0) n=mul(n,-1);
        const distances = vertices.map(v => dot(n,sub(v,a)));
        if (distances.some(x=>x>1e-6)) continue;
        const ids = range(vertices.length).filter(id=>Math.abs(distances[id])<1e-6);
        const key = ids.join(',');
        if (faces.has(key)) continue;
        const center=mean(ids.map(id=>vertices[id]));
        const first = ids.map(id=>vertices[id]).sort((v,w)=>hypot(...sub(w,center))-hypot(...sub(v,center)))[0];
        let up=norm(sub(first,center)), right=cross(up,n);
        const angle = v => Math.atan2(dot(sub(v,center),up),dot(sub(v,center),right));
        const pts=ids.map(id=>vertices[id]).sort((v,w)=>angle(v)-angle(w));
        if (pts.length===4 && vertices.length===8) {
          up=norm(sub(pts[0],pts[1])); right=cross(up,n);
        }
        faces.set(key,{n,center,up,right,pts,radius:Math.min(...pts.map(v=>hypot(...sub(v,center))))});
      }
    });
    return [...faces.values()];
  }

  const shapes = new Map();
  function geometry(sides) {
    if (shapes.has(sides)) return shapes.get(sides);
    const phi=(1+Math.sqrt(5))/2;
    const vertices=[];
    for (const a of [-1,1]) for (const b of [-1,1]) {
      if(sides===4) vertices.push(norm([a,b,a*b]));
      if(sides===6) vertices.push(norm([a,b,-1]),norm([a,b,1]));
      if(sides===8 && b===1) vertices.push([a,0,0],[0,a,0],[0,0,a]);
      if(sides===20) vertices.push(norm([0,a,b*phi]),norm([a,b*phi,0]),norm([b*phi,0,a]));
    }
    if(sides===12) vertices.push(...geometry(20).map(f=>f.n));
    if(sides===10) {
      const z=(1-cos(pi/5))/(1+cos(pi/5));
      vertices.push([0,0,1],[0,0,-1],...range(10).map(i=>[.9*cos(i*pi/5),.9*sin(i*pi/5),i%2 ? z : -z]));
    }
    const faces=hull(vertices);
    const order=[20,8,14,2,12,6,18,4,10,16];
    let next=0;
    for(const face of faces) {
      if(face.number) continue;
      face.number=sides===20 ? order[next++] : sides-next++;
      const other=faces.find(f=>dot(f.n,face.n)<-.999);
      if(other) other.number=sides+1-face.number;
    }
    shapes.set(sides,faces);
    return faces;
  }

  function visibleDice(result) {
    const out=[];
    // Keep the animation bounded even for a full formation of multiattackers.
    for(const row of result.rows) {
      for (const roll of [row.hit,row.value]) {
        if(!roll) continue;
        for(const group of roll.groups) {
          for(const face of group.faces || []) {
            const item = { ...face, sides:group.sides, damage:!!row.hit && roll!==row.hit };
            if (group.sides===100) {
              const n=face.value%100;
              out.push({...item,sides:10,value:Math.floor(n/10)||10,tens:true},
                       {...item,sides:10,value:n%10||10,ones:true});
            } else out.push(item);
            if(out.length>=6) return out.slice(0,6);
          }
        }
      }
    }
    return out;
  }

  function paintDie(c,item,x,y,r,t,seed) {
    const standard=[4,6,8,10,12,20].includes(item.sides);
    const faces=geometry(standard?item.sides:20);
    const front=faces.find(f=>f.number===(standard?item.value:20));
    const base=[front.right,front.up,front.n];
    const phase=(1-t)**1.65;
    // Keep the resting body visibly three-dimensional for flat-facing solids.
    const tip=item.sides===6 ? .38 : item.sides===4 ? .12 : 0;
    const turn=item.sides===6 ? -.46 : item.sides===4 ? -.68 : 0;
    const rx=tip+phase*(8+seed*.7), ry=turn+phase*(seed%2?-1:1)*(10+seed*.4), rz=phase*(3+seed);
    function rotate(v) {
      const [a,b,z]=transform(base,v);
      const d=b*cos(rx)-z*sin(rx), e=b*sin(rx)+z*cos(rx);
      const f=a*cos(ry)+e*sin(ry), g=e*cos(ry)-a*sin(ry);
      return [f*cos(rz)-d*sin(rz),f*sin(rz)+d*cos(rz),g];
    }
    const cam=5;
    function project(v) {
      const [a,b,z]=rotate(v);
      const scale=.96*r*cam/(cam-z);
      return [a*scale,-b*scale];
    }
    function polygon(pts) {
      c.beginPath();
      pts.forEach(([a,b],i) => i ? c.lineTo(a,b) : c.moveTo(a,b));
      c.closePath();
    }
    c.save();
    c.translate(x,y);
    if(!item.kept && t===1) c.globalAlpha=.53;
    c.lineJoin='round';
    const hue=item.damage ? 188 : 263;
    const visible=faces.filter(f=>rotate(f.n)[2]*cam>dot(f.n,f.center));
    for (const face of visible) {
      const n=rotate(face.n), [cx,cy]=project(face.center);
      const pts=face.pts.map(project);
      const light=dot(n,[-.43,.69,.56]);
      const L=24+18*light+3*sin(face.number*7);
      const size=face.radius*r;
      const g=c.createLinearGradient(cx-size*.7,cy-size,cx+size*.45,cy+size*.7);
      g.addColorStop(0,'hsl('+(hue-9)+' 83% '+(L+25)+'%)');
      g.addColorStop(.48,'hsl('+hue+' 66% '+L+'%)');
      g.addColorStop(1,'hsl('+(hue+11)+' 74% '+Math.max(9,L-17)+'%)');
      polygon(pts);
      c.fillStyle=g; c.fill();
      c.lineWidth=Math.max(.85,r*.023);
      c.strokeStyle='#3c213b'; c.stroke();
      const inset=k=>pts.map(([u,v])=>[cx+(u-cx)*k,cy+(v-cy)*k]);
      polygon(inset(.89)); c.lineWidth=Math.max(.46,r*.007);
      c.strokeStyle='rgba(254,217,145,.55)'; c.stroke();
      c.save();
      c.clip();
      const sheen=c.createLinearGradient(-r,-r,r*.55,r);
      sheen.addColorStop(0,'#fff9ff80');
      sheen.addColorStop(.25,'#f8bdff10');
      sheen.addColorStop(.33,'#ffe6ff30');
      sheen.addColorStop(.34,'#ffe6ff0a');
      sheen.addColorStop(.7,'#835efa10');
      sheen.addColorStop(1,'#caa5ff49');
      c.fillStyle=sheen; c.fillRect(-r,-r,2*r,2*r);
      c.restore();
      // Fine inclusions and reflections in the polished faces.
      if(r>55) {
        c.save();
        c.clip();
        c.fillStyle='rgba(255,237,251,.65)';
        for(let j=0;j<48;j++) {
          const a=face.number*29+j*17;
          const k=(j%9===1?.011:.005)*r;
          c.fillRect(cx+size*sin(a*43.5),cy+size*cos(a*3.1),k,k);
        }
        c.restore();
      }
      if(n[2]<.22) continue;
      const vec=v=>sub(project(add(face.center,mul(v,.05))),[cx,cy]).map(a=>a/.05/r);
      const [xx,xy]=vec(face.right), [yx,yy]=vec(mul(face.up,-1));
      let label=standard ? face.number : face===front ? item.value : '';
      if(item.tens) label=face.number===10?'00':face.number+'0';
      if(item.ones && face.number===10) label=0;
      c.save();
      c.transform(xx,xy,yx,yy,cx,cy);
      const fs=size*(face.pts.length===3?.70:face.pts.length===5?.95:.94);
      c.font='bold '+fs+'px Georgia, serif';
      c.textAlign='center';
      const gold=c.createLinearGradient(0,-.4*fs,0,.43*fs);
      gold.addColorStop(0,'#fffde3'); gold.addColorStop(.53,'#ffe4a3'); gold.addColorStop(1,'#e2a14f');
      c.fillStyle=gold; c.strokeStyle='#28102c';
      c.lineWidth=fs*.075;
      c.strokeText(label,0,fs*.35,size*1.05);
      c.fillText(label,0,fs*.32,size*1.05);
      if(label===6||label===9) c.fillRect(-fs*.14,fs*.393,fs*.28,fs*.034);
      c.restore();
    }
    const rim=c.createLinearGradient(-r,-r*.8,r*.7,r);
    for (const [pos,color] of [[0,'#ffdd8a'],[.2,'#fffce9'],[.5,'#d59c5b'],[.68,'#ffeab0'],[1,'#b9763b']]) rim.addColorStop(pos,color);
    c.strokeStyle=rim;
    c.lineWidth=Math.max(1,r*.016);
    for(const f of visible) {polygon(f.pts.map(project)); c.stroke();}
    c.restore();
  }

  function aura(c,x,y,r) {
    c.save();
    c.translate(x,y);
    const glow=c.createRadialGradient(0,0,r*.45,0,0,r*1.55);
    glow.addColorStop(0,'#8c52ef94'); glow.addColorStop(.5,'#cb98ff4a'); glow.addColorStop(1,'#955cff00');
    c.fillStyle=glow; c.fillRect(-r*2,-r*2,r*4,r*4);
    c.strokeStyle='#ffe39cb5'; c.lineWidth=1;
    for (const k of [1.13,1.18]) {
      c.beginPath(); c.arc(0,0,k*r,0,tau); c.stroke();
    }
    for(let i=0;i<72;i++) {
      c.rotate(tau/72);
      c.beginPath(); c.moveTo(0,r*1.13); c.lineTo(0,r*(i%9===0 ? 1.29 : i%3===0 ? 1.21 : 1.16)); c.stroke();
      if(i%9===0) {
        c.fillStyle='#ffe7a5';
        c.beginPath(); c.moveTo(0,1.07*r); c.lineTo(3,1.16*r); c.lineTo(0,1.25*r); c.lineTo(-3,1.16*r); c.fill();
      }
    }
    c.restore();
    c.save();
    c.translate(x,y);
    c.shadowBlur=6; c.shadowColor='#ffc659'; c.fillStyle='#fff1cd';
    for(let i=1;i<=66;i++) {
      const a=i*5.893, d=(1+Math.abs(sin(i*43))*.95)*r;
      const sx=cos(a)*d, sy=sin(a)*d*.74, k=i%11===0 ? 3.2 : (i%3+1)*.41;
      c.beginPath(); c.moveTo(sx-k,sy); c.lineTo(sx,sy-k*1.85); c.lineTo(sx+k,sy); c.lineTo(sx,sy+k*1.85); c.fill();
    }
    c.restore();
  }
  function attach(canvas) {
    const c=canvas.getContext('2d');
    let current=[{sides:20,value:20,kept:true}], started=0, duration=0, raf=0, rolled=false, spin=0;
    function render(time) {
      const width=canvas.clientWidth,height=canvas.clientHeight, dpr=Math.min(2,window.devicePixelRatio||1);
      if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)) {
        canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
      }
      c.setTransform(dpr,0,0,dpr,0,0);
      c.clearRect(0,0,width,height);
      const p=duration ? Math.max(0,Math.min(1,(time-started)/duration)) : 1;
      const area=height-(rolled ? (width<530?74:68) : 0);
      const cy=area*.5;
      const n=current.length;
      const r=Math.max(4,Math.min(area*(n===1?.378:.34),width/(2.36*n+1),n===1 ? 142 : 96));
      if(n===1) aura(c,width/2,cy,r);
      current.forEach((item,i)=>{
        const dest=width/2+(i-(n-1)/2)*2.32*r;
        const x=dest+Math.min(140,r*1.8)*(1-p)**2*(i%2?1:-1);
        const bounce=p<.55 ? 1-(p/.55)**2 : p<.83 ? .38*(1-((p-.69)/.14)**2) : .095*(1-((p-.915)/.085)**2);
        const y=cy-r*bounce*.82;
        c.save();
        c.translate(x,cy+r*(item.sides===4?.63:item.sides===10?.78:.91)); c.scale(1,.14);
        const shadow=c.createRadialGradient(0,0,0,0,0,r*1.12);
        shadow.addColorStop(0,'#140b2be0');shadow.addColorStop(1,'#11082000');
        c.fillStyle=shadow; c.fillRect(-1.15*r,-1.15*r,2.3*r,2.3*r); c.restore();
        paintDie(c,item,x,y,r,p,1+(spin+i)%8);
      });
      if(p<1) raf=requestAnimationFrame(render);
    }
    function show(result, speed='instant') {
      rolled=!!result;
      current=result ? visibleDice(result) : [{sides:20,value:20,kept:true}];
      duration=speed==='full'?820:speed==='fast'?320:0;
      started=performance.now();
      spin=Math.floor(started)%8;
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(render);
    }
    new ResizeObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(render);}).observe(canvas);
    show(null);
    return show;
  }
  return {attach,geometry,visibleDice};
})();
if (typeof module === 'object') module.exports=DiceStage;
