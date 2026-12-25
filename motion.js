'use strict';

// Cosmetic randomness only. Nothing here reads the dice engine or chooses a face.
// Sample once per throw, never per frame, so the path is independent of frame rate.
const ThrowMotion=(()=>{
  const {sin,cos,PI}=Math;
  function plan(count,random=Math.random) {
    const between=(min,max)=>min+(max-min)*random();
    const direction=random()<.5?-1:1;
    const span=between(1.65,3.5)*direction;
    return Array.from({length:count},(_,i)=>{
      const axis=between(0,2*PI),tilt=between(-.62,.62);
      const bounce=between(.34,.53);
      // Free fall from rest, two rebounds and a short final rock.
      // The first rebound is twice the initial fall time times restitution.
      const fall=1/(1+2*bounce+2*bounce**2);
      const second=fall*(1+2*bounce);
      return {
        axis:[cos(axis)*cos(tilt),sin(axis)*cos(tilt),sin(tilt)],
        spin:between(1.35,2.85)*2*PI*(random()<.5?-1:1),
        precession:between(-2.3,2.3),
        lean:between(-.115,.115),twist:between(-.12,.12),
        span,drift:between(-.12,.12),height:between(.68,1.28),
        delay:count===1?0:between(0,.055)+.012*i,
        duration:between(.79,.88),bounce,fall,second,
        skid:between(-.19,.19),spark:between(0,2*PI)
      };
    });
  }

  function sample(m,progress) {
    const t=Math.max(0,Math.min(1,(progress-m.delay)/m.duration));
    const {fall,second,bounce}=m;
    const rebound=(start,end)=>{
      const u=(t-start)/(end-start);
      return 4*u*(1-u);
    };
    const height=t<fall?1-(t/fall)**2:t<second?bounce**2*rebound(fall,second):
      bounce**4*rebound(second,1);
    const contact=t<fall?-1:t<second?t-fall:t-second;
    const flash=contact<0?0:Math.max(0,1-contact/.17)**2*(t<second?1:.4);
    const remaining=(1-t)**2;
    const rock=t<fall?0:sin(PI*(t-fall)/(second-fall)*2)*remaining;
    return {
      t, height:m.height*height,flash,
      travel:remaining, drift:m.drift*remaining+m.skid*rock,
      angle:m.spin*remaining+rock*.48,
      pitch:m.precession*(1-t)*sin(PI*t)+.18*rock,
      lean:m.lean,twist:m.twist
    };
  }

  // Rodrigues rotation about the throw's axis. Compute the matrix once per die.
  function rotation([x,y,z],angle) {
    const c=cos(angle),s=sin(angle),d=1-c;
    return [[c+d*x*x,d*x*y-s*z,d*x*z+s*y],
            [d*y*x+s*z,c+d*y*y,d*y*z-s*x],
            [d*z*x-s*y,d*z*y+s*x,c+d*z*z]];
  }
  return {plan,sample,rotation};
})();
if(typeof module==='object') module.exports=ThrowMotion;
