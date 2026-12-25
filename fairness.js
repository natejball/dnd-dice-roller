'use strict';

// Run only on the separate check page. Each test uses the production roll engine.
const Fairness = (engine => {
  const sample=1_000_000;
  function suite(dice) {
    const checks=3*dice.length+2;
    return {dice,checks,threshold:.01/checks,millions:dice.length+2};
  }
  const full=suite(Array.from({length:99},(_,i)=>i+2));
  const quick=suite([2,4,6,8,10,12,20,30,41,100]);

  // Chi-square upper tail Q(df/2, statistic/2). For integer degrees of
  // freedom, gamma's argument is an integer or half-integer.
  function tail(df,stat) {
    if(!Number.isInteger(df)||df<1||!(stat>=0)) throw Error('Invalid test statistic');
    if(stat===0) return 1;
    if(stat===Infinity) return 0;
    const a=df/2,x=stat/2;
    let logGamma=df%2 ? Math.log(Math.PI)/2 : 0;
    for(let k=df%2 ? .5 : 1;k<a;k++) logGamma+=Math.log(k);
    const factor=Math.exp(a*Math.log(x)-x-logGamma);
    if(x<a+1) {
      // Convergent power series for the lower tail.
      let term=1/a,sum=term;
      for(let i=1;i<=10000;i++) {
        term*=x/(a+i);
        sum+=term;
        if(term<sum*1e-14) return Math.max(0,1-factor*sum);
      }
    } else {
      // Continued fraction for the upper tail avoids loss of small p-values.
      const safe=v=>Math.abs(v)<1e-280 ? 1e-280 : v;
      let b=x+1-a,c=1e280,d=1/b,f=d;
      for(let i=1;i<=10000;i++) {
        const k=i*(a-i);
        b+=2;
        d=1/safe(b+k*d);
        c=safe(b+k/c);
        f*=c*d;
        if(Math.abs(c*d-1)<1e-14) return Math.min(1,factor*f);
      }
    }
    throw Error('Could not compute a test probability.');
  }
  function fit(counts,expected) {
    let stat=0;
    for(let i=0;i<counts.length;i++) {
      const e=expected(i);
      if(e<5) throw Error('Too few expected observations.');
      stat+=(counts[i]-e)**2/e;
    }
    return tail(counts.length-1,stat);
  }
  function collect(sides,mode='normal') {
    const faces=new Uint32Array(sides),pairs=new Uint32Array(sides*sides);
    let low=0,high=0,last=0,runs=0,n=0,prev=0;
    function record(value) {
      if(!Number.isInteger(value)||value<1||value>sides) throw Error('Roll out of bounds');
      faces[value-1]++;
      if(n%2) pairs[prev*sides+value-1]++;
      else prev=value-1;
      n++;
      // Omit the exact midpoint for odd dice from the runs test alone.
      const sign=Math.sign(2*value-sides-1);
      if(sign) {
        if(sign!==last) runs++;
        if(sign>0) high++; else low++;
        last=sign;
      }
    }
    function finish() {
      if(mode!=='normal') {
        const expected=i=>n*(2*(mode==='advantage'?i:sides-1-i)+1)/sides**2;
        return {faces:fit(faces,expected)};
      }
      const size=high+low,product=2*low*high;
      const variance=product*(product-size)/(size**2*(size-1));
      const diff=runs-(1+product/size);
      return {
        faces:fit(faces,()=>n/sides),
        pairs:fit(pairs,()=>Math.floor(n/2)/sides**2),
        // A squared standard normal has a chi-square distribution with one df.
        runs:Math.min(low,high)<=10 ? 0 : tail(1,diff**2/variance)
      };
    }
    return {record,finish};
  }

  async function run(onRow=()=>{},yieldUI=async()=>{},plan=full) {
    const rows=[];
    for(const [sides,mode] of [...plan.dice.map(s=>[s,'normal']),[20,'advantage'],[20,'disadvantage']]) {
      const data=collect(sides,mode);
      const normal=mode==='normal';
      const terms=engine.parse(normal?'200d'+sides:'1d20');
      for(let i=0;i<sample;i+=normal?200:1) {
        const result=engine.evaluate(terms,mode);
        if(normal) {
          for(const f of result.groups[0].faces) data.record(f.value);
        } else data.record(result.total);
        if(i%(normal?200000:50000)===0) await yieldUI();
      }
      const row={die:'d'+sides+(normal?'':' '+mode),...data.finish()};
      rows.push(row);
      onRow(row);
    }
    return rows;
  }
  return {tail,collect,run,full,quick,sample};
})(typeof module==='object'?require('./dice.js'):Dice);

if(typeof module==='object') module.exports=Fairness;
else {
  const button=document.getElementById('start'),status=document.getElementById('status');
  const table=document.querySelector('tbody'),progress=document.querySelector('progress');
  const selector=document.getElementById('suite');
  const selected=()=>selector.value==='quick'?Fairness.quick:Fairness.full;
  function ready() {
    const plan=selected();
    table.replaceChildren();
    progress.max=plan.checks;
    progress.value=0;
    status.textContent='Ready for '+plan.checks+' checks · '+plan.millions+' million results';
    document.getElementById('cutoff').textContent=plan.threshold.toPrecision(5);
  }
  selector.onchange=ready;
  ready();
  button.onclick=async()=>{
    const plan=selected();
    button.disabled=selector.disabled=true;
    table.replaceChildren();
    let done=0,flags=0;
    progress.value=0;
    status.textContent='Sampling dice…';
    try {
      await Fairness.run(row=>{
        const tr=table.insertRow();
        tr.insertCell().textContent=row.die;
        for(const key of ['faces','pairs','runs']) {
          const cell=tr.insertCell(),p=row[key];
          if(p==null) {cell.textContent='—';continue;}
          if(!Number.isFinite(p)||p<0||p>1) throw Error('Invalid test probability.');
          cell.textContent=p.toPrecision(4);
          if(p<plan.threshold) {cell.className='flagged';cell.textContent+=' ⚑';flags++;}
          done++;
        }
        progress.value=done;
        status.textContent=done+' of '+plan.checks+' checks complete · '+row.die;
      },()=>new Promise(resolve=>setTimeout(resolve,0)),plan);
      if(done!==plan.checks) throw Error('Missing results.');
      status.textContent=flags ? flags+' of '+done+' checks flagged for review' : 'No flags in '+done+' checks · '+plan.millions+' million results';
    } catch(err) {
      status.textContent='Check incomplete. '+err.message;
    } finally {button.disabled=selector.disabled=false;}
  };
}
