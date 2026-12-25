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
  const maxFaces=100;
  const standardSizes=[4,6,8,10,12,20];

  // Clip each tangent plane against all the other planes. This constructs one
  // real polygon per number without generating a giant set of candidate hulls.
  function cutGem(sides) {
    const normals=[];
    const numbered=sides;
    if(sides===30) {
      // The 30 edge midpoints of an icosahedron give a rhombic triacontahedron.
      for(const {pts} of geometry(20)) for(let i=0;i<3;i++) {
        const n=norm(add(pts[i],pts[(i+1)%3]));
        if(!normals.some(m=>dot(m,n)>.99999)) normals.push(n);
      }
    } else if(sides===2||sides===3) {
      // Coin with a narrow rim, or three numbered faces with blank end caps.
      const ring=n=>range(n).map(i=>[cos(tau*i/n),sin(tau*i/n),0]);
      const caps=[[0,0,1],[0,0,-1]];
      normals.push(...(sides===2?[...caps,...ring(24)]:[...ring(3),...caps]));
    } else {
      // Equal-area bands with a golden-angle increment also work for odd counts.
      for(let i=0;i<sides;i++) {
        const z=1-(2*i+1)/sides, rad=Math.sqrt(1-z*z), theta=i*pi*(3-Math.sqrt(5));
        normals.push([rad*cos(theta),rad*sin(theta),z]);
      }
    }
    const planes=normals.map((n,i)=>({n,d:sides===2&&i<2?.16:sides===3&&i>=3?1.35:1}));
    const polygons=planes.map(({n,d},i)=>{
      const up=norm(cross(n,Math.abs(n[0])<.9?[1,0,0]:[0,1,0]));
      const right=cross(up,n),base=mul(n,d);
      let pts=[[-8,-8],[8,-8],[8,8],[-8,8]].map(([a,b])=>add(base,add(mul(right,a),mul(up,b))));
      for(const [j,plane] of planes.entries()) {
        if(i===j) continue;
        const next=[];
        for(let k=0;k<pts.length;k++) {
          const a=pts[k],b=pts[(k+1)%pts.length];
          const da=dot(a,plane.n)-plane.d,db=dot(b,plane.n)-plane.d;
          if(da<=1e-9) next.push(a);
          if((da>1e-9)!==(db>1e-9)) next.push(add(a,mul(sub(b,a),da/(da-db))));
        }
        pts=next;
      }
      pts=pts.filter((v,k)=>hypot(...sub(v,pts[(k+1)%pts.length]))>1e-7);
      return {n,up,right,pts,number:i<numbered?i+1:0};
    });
    const scale=1/Math.max(...polygons.flatMap(f=>f.pts.map(v=>hypot(...v))));
    for(const f of polygons) {
      f.pts=f.pts.map(v=>mul(v,scale));
      f.center=mean(f.pts);
      const distances=f.pts.map((v,i)=>{
        const edge=norm(sub(f.pts[(i+1)%f.pts.length],v));
        return hypot(...cross(sub(f.center,v),edge));
      });
      f.radius=Math.min(...distances)*1.35;
    }
    return polygons;
  }
  function geometry(sides) {
    // Very large dice use a reusable jewel with the exact result on its face.
    if(sides>maxFaces) return geometry(12);
    if (shapes.has(sides)) return shapes.get(sides);
    if(!standardSizes.includes(sides)) {
      const faces=cutGem(sides);
      shapes.set(sides,faces);
      return faces;
    }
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

  function visibleDice(result,paired=false) {
    const out=[];
    // Keep the animation bounded even for a full formation of multiattackers.
    for(const row of result.rows) {
      for (const roll of [row.hit,row.value,row.saveRoll]) {
        if(!roll) continue;
        for(const group of roll.groups) {
          for(const face of group.faces || []) {
            const item = { ...face, sides:group.sides, damage:!!row.hit && roll!==row.hit };
            if (paired && group.sides===100) {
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

  function model(item) {
    const jewel=item.sides>maxFaces;
    const faces=geometry(item.sides);
    const front=faces.find(f=>f.number===(jewel?12:item.value));
    return {faces,front,jewel};
  }

  // Share one sheet of gold numerals during dense throws. Hundreds of tiny
  // rotated text layouts per frame are expensive when six d100s roll together.
  // The settled faces still use full-resolution text.
  let numerals;
  function paintNumber(c,label,size) {
    if(!numerals) {
      numerals=document.createElement('canvas');
      numerals.width=640;numerals.height=480;
      const ctx=numerals.getContext('2d');
      ctx.fillStyle='#ffe4a3';
      ctx.font='bold 40px Georgia, serif';
      ctx.textAlign='center';
      for(let i=0;i<100;i++) ctx.fillText(i+1,(i%10)*64+32,Math.floor(i/10)*48+37,55);
    }
    const id=label-1;
    c.drawImage(numerals,(id%10)*64,Math.floor(id/10)*48,64,48,-size*.8,-size*.6,size*1.6,size*1.2);
  }

  function paintDie(c,item,x,y,r,track,pose) {
    const custom=!standardSizes.includes(item.sides);
    const {faces,front,jewel}=model(item);
    const dense=faces.length>48;
    const moving=dense && pose.t<.98;
    const base=[front.right,front.up,front.n];
    // Keep the resting body visibly three-dimensional for flat-facing solids.
    const tip=item.sides===6 ? .38 : item.sides===4 ? .12 : 0;
    const turn=item.sides===6 ? -.46 : item.sides===4 ? -.68 : item.sides===2 ? -.26 : 0;
    const rx=tip+pose.pitch, ry=turn+pose.lean*(dense?.38:1), rz=pose.twist;
    const spin=ThrowMotion.rotation(track.axis,pose.angle);
    const sx=sin(rx),cx=cos(rx),sy=sin(ry),cy=cos(ry),sz=sin(rz),cz=cos(rz);
    function axis(v) {
      const [a,b,z]=transform(spin,transform(base,v));
      const d=b*cx-z*sx, e=b*sx+z*cx;
      const f=a*cy+e*sy, g=e*cy-a*sy;
      return [f*cz-d*sz,f*sz+d*cz,g];
    }
    // Compose rotations once for this frame, then project each polygon only once.
    const u=axis([1,0,0]),v=axis([0,1,0]),w=axis([0,0,1]);
    function rotate([a,b,d]) {
      return [a*u[0]+b*v[0]+d*w[0],a*u[1]+b*v[1]+d*w[1],a*u[2]+b*v[2]+d*w[2]];
    }
    const cam=5;
    function project(v) {
      const [a,b,z]=rotate(v);
      const scale=.96*r*cam/(cam-z);
      return [a*scale,-b*scale];
    }
    function polygon(pts,append=false) {
      if(!append) c.beginPath();
      pts.forEach(([a,b],i) => i ? c.lineTo(a,b) : c.moveTo(a,b));
      c.closePath();
    }
    c.save();
    c.translate(x,y);
    if(!item.kept) c.globalAlpha=1-.47*pose.t**3;
    c.lineJoin='round';
    const hue=item.damage ? 188 : custom ? 239 : 263;
    const visible=[];
    const sheen=c.createLinearGradient(-r,-r,r*.55,r);
    sheen.addColorStop(0,'#fff9ff80');
    sheen.addColorStop(.25,'#f8bdff10');
    sheen.addColorStop(.33,'#ffe6ff30');
    sheen.addColorStop(.34,'#ffe6ff0a');
    sheen.addColorStop(.7,'#835efa10');
    sheen.addColorStop(1,'#caa5ff49');
    for (const face of faces) {
      const n=rotate(face.n);
      if(n[2]*cam<=dot(face.n,face.center)) continue;
      const [cx,cy]=project(face.center);
      const pts=face.pts.map(project);
      visible.push(pts);
      const focus=dense&&face===front&&!moving;
      const light=dot(n,[-.43,.69,.56]);
      const L=24+18*light+3*sin(face.number*7);
      const size=face.radius*r;
      polygon(pts);
      if(moving) {
        c.fillStyle='hsl('+hue+' 70% '+Math.round(L)+'%)';
      } else {
        const g=c.createLinearGradient(cx-size*.7,cy-size,cx+size*.45,cy+size*.7);
        g.addColorStop(0,'hsl('+(hue-9)+' 83% '+(L+25)+'%)');
        g.addColorStop(.48,'hsl('+hue+' 66% '+L+'%)');
        g.addColorStop(1,'hsl('+(hue+11)+' 74% '+Math.max(9,L-17)+'%)');
        c.fillStyle=g;
      }
      c.fill();
      c.lineWidth=Math.max(.85,r*.023);
      c.strokeStyle='#3c213b'; c.stroke();
      const inset=k=>pts.map(([u,v])=>[cx+(u-cx)*k,cy+(v-cy)*k]);
      if(!moving) {
        polygon(inset(.89)); c.lineWidth=focus?Math.max(1,r*.019):Math.max(.46,r*.007);
        c.strokeStyle=focus?'#fff0b5':'rgba(254,217,145,.55)'; c.stroke();
      }
      c.fillStyle=sheen; c.fill();
      // Fine inclusions and reflections in the polished faces.
      if(r>55 && !dense) {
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
      if(n[2]<(moving?.4:.22)||!face.number||(jewel&&face!==front)) continue;
      const vec=v=>sub(project(add(face.center,mul(v,.05))),[cx,cy]).map(a=>a/.05/r);
      const [xx,xy]=vec(face.right), [yx,yy]=vec(mul(face.up,-1));
      let label=jewel ? item.value : face.number;
      if(item.tens) label=face.number===10?'00':face.number+'0';
      if(item.ones && face.number===10) label=0;
      c.save();
      c.transform(xx,xy,yx,yy,cx,cy);
      const fs=size*(jewel ? Math.min(1,2.55/String(label).length) : focus ? 1.12 : custom ? .93 : face.pts.length===3?.70:face.pts.length===5?.95:.94);
      if(custom&&face!==front) c.globalAlpha*=dense?.58:.7;
      if(moving) {
        paintNumber(c,label,fs);
        c.restore();
        continue;
      }
      c.font='bold '+fs+'px Georgia, serif';
      c.textAlign='center';
      const gold=c.createLinearGradient(0,-.4*fs,0,.43*fs);
      gold.addColorStop(0,'#fffde3'); gold.addColorStop(.53,'#ffe4a3'); gold.addColorStop(1,'#e2a14f');
      c.fillStyle=gold; c.strokeStyle='#28102c';
      c.lineWidth=fs*.075;
      c.strokeText(label,0,fs*.35,size*(custom?1.28:1.05));
      c.fillText(label,0,fs*.32,size*(custom?1.28:1.05));
      if(label===6||label===9) c.fillRect(-fs*.14,fs*.393,fs*.28,fs*.034);
      c.restore();
    }
    const rim=c.createLinearGradient(-r,-r*.8,r*.7,r);
    for (const [pos,color] of [[0,'#ffdd8a'],[.2,'#fffce9'],[.5,'#d59c5b'],[.68,'#ffeab0'],[1,'#b9763b']]) rim.addColorStop(pos,color);
    c.strokeStyle=rim;
    c.lineWidth=dense?Math.max(.55,r*.009):Math.max(1,r*.016);
    c.beginPath();
    for(const pts of visible) polygon(pts,true);
    c.stroke();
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
  function impact(c,x,y,r,track,pose) {
    if(!pose.flash||r<20) return;
    c.save();
    c.translate(x,y);
    c.globalAlpha=pose.flash;
    c.fillStyle='#ffe2a0';
    const burst=1-Math.sqrt(pose.flash);
    for(let i=0;i<14;i++) {
      const angle=track.spark+i*2.4;
      const u=cos(angle)*r*(.6+burst*1.1);
      const v=-Math.abs(sin(angle))*r*burst*.75;
      const w=r*(.009+.011*(i%3));
      c.beginPath();c.moveTo(u-w,v);c.lineTo(u,v-w*2);c.lineTo(u+w,v);c.lineTo(u,v+w*2);c.fill();
    }
    c.restore();
  }
  function attach(canvas) {
    const c=canvas.getContext('2d');
    let current,tracks,started=0,duration=0,raf=0,rolled=false,fixed;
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
      if(!n) {
        // A fixed effect has a value, but no die to animate.
        c.save();
        aura(c,width/2,cy,r);
        c.translate(width/2,cy);
        c.shadowColor='#150d2b';c.shadowBlur=10;
        c.textAlign='center';c.textBaseline='middle';
        c.font='bold '+r*1.1+'px Georgia, serif';
        c.lineWidth=4;c.strokeStyle='#281834';c.fillStyle='#ffdc90';
        c.strokeText(fixed.amount,0,-r*.13,width*.8);
        c.fillText(fixed.amount,0,-r*.13,width*.8);
        c.font='bold '+Math.max(12,r*.2)+'px Segoe UI, sans-serif';
        c.fillStyle='#fff5e7';
        c.strokeText(fixed.label,0,r*.62);c.fillText(fixed.label,0,r*.62);
        c.restore();
        return;
      }
      if(n===1) {
        c.save();
        c.globalAlpha=.3+.7*p;
        aura(c,width/2,cy,r);
        c.restore();
      }
      // Keep neighbouring trajectories in distinct lanes on narrow screens.
      const room=Math.max(0,width/2-((n-1)*1.16+1.17)*r);
      current.forEach((item,i)=>{
        const track=tracks[i],pose=ThrowMotion.sample(track,p);
        const dest=width/2+(i-(n-1)/2)*2.32*r;
        const travel=n===1?pose.travel:(1-p)**2;
        const x=dest+Math.max(-room,Math.min(room,r*track.span))*travel+r*pose.drift;
        // Perspective on the approach leaves room for a higher initial arc.
        const size=r*(1-.20*pose.travel);
        const y=cy-Math.min(r*.84,(cy-r*.79)/1.28)*pose.height;
        const floor=cy+r*(item.sides===4?.63:item.sides===10?.78:.91);
        c.save();
        c.translate(x,floor);c.scale(1+.13*pose.height,.14+.035*pose.height);
        c.globalAlpha=1-.55*pose.height;
        const shadow=c.createRadialGradient(0,0,0,0,0,r*1.12);
        shadow.addColorStop(0,'#140b2be0');shadow.addColorStop(1,'#11082000');
        c.fillStyle=shadow; c.fillRect(-1.15*r,-1.15*r,2.3*r,2.3*r); c.restore();
        impact(c,x,floor,r,track,pose);
        paintDie(c,item,x,y,size,track,pose);
      });
      if(p<1) raf=requestAnimationFrame(render);
    }
    function show(result, speed='instant', paired=false) {
      rolled=!!result;
      current=result ? visibleDice(result,paired) : [{sides:20,value:20,kept:true}];
      if(!current.length) fixed={amount:result.total+(result.pending?' / '+result.savedTotal:''),
        label:result.kind==='temp'?'TEMPORARY HP':result.kind==='heal'?'HEALING':result.pending?'FAILED / SAVED':'DAMAGE'};
      duration=!current.length?0:speed==='full'?1040:speed==='fast'?380:0;
      tracks=ThrowMotion.plan(current.length,duration?Math.random:()=>.5);
      started=performance.now();
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(render);
    }
    new ResizeObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(render);}).observe(canvas);
    show(null);
    return show;
  }
  return {attach,geometry,visibleDice,model,maxFaces};
})();
if (typeof module === 'object') module.exports=DiceStage;
