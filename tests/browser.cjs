'use strict';
// Optional smoke tests, run with Playwright and Chrome installed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const fs=require('node:fs/promises');

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(3500);
    await p.goto(pathToFileURL(resolve(__dirname,'..','index.html')).href);
    const click=s=>p.locator(s).click();
    const fill=(s,v)=>p.locator(s).fill(v);
    const read=s=>p.locator(s).innerText();
    const close=()=>click('#close');
    await click('#customDie');
    for(const bad of ['1','2.5','1000001']) {
      await fill('#sideCount',bad);
      await click('#dieForm button[type=submit]');
      assert.equal(await p.locator('#sideCount:invalid').count(),1);
    }
    await close();
    await fill('#quantity','2');
    await fill('#modifier','4');
    for(const n of [30,41,30]) {
      await click('#customDie');
      await click('[data-example="'+n+'"]');
      await click('#dieForm button[type=submit]');
      assert.equal(await p.inputValue('#formula'),'2d'+n+' + 4');
      await click('#roll');
      const result=Number(await read('#latest b'));
      assert.ok(result>=6&&result<=2*n+4);
    }
    await p.reload();
    assert.equal(await p.locator('#savedDice [data-die]').count(),2);
    await click('[data-die="41"]');
    assert.equal(await p.inputValue('#formula'),'1d41');
    await click('[data-forget="41"]');
    assert.equal(await p.inputValue('#formula'),'1d20');
    for(const n of [41,1000000,321,177,120,65]) {
      await click('#customDie');
      await fill('#sideCount',String(n));
      await click('#dieForm button[type=submit]');
    }
    await click('#roll');
    await p.waitForTimeout(1150);
    assert.equal(await p.locator('[data-die="65"][aria-pressed="true"]').count(),1);
    console.log('Custom dice validation, saving, selection, removal and animation passed.');
    await click('[data-die="100"]');
    await click('#roll');
    const percentile=await read('#latest b');
    assert.ok(Number(percentile)>=1&&Number(percentile)<=100);
    await click('#settings');
    assert.equal(await p.isChecked('#pairedPercentile'),false);
    await click('#pairedPercentile');
    await close();
    assert.equal(await read('#latest b'),percentile);
    await p.reload();
    await click('#settings');
    assert.equal(await p.isChecked('#pairedPercentile'),true);
    await click('#pairedPercentile');
    await close();
    // Exercise real Chrome drawing commands at two points during flight and at
    // rest for every new size. Supply the highest face as the known result.
    const rendered=await p.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.style.cssText='width:900px;height:300px;position:absolute;left:-2000px;';
      document.body.append(canvas);
      const ctx=canvas.getContext('2d'),fill=ctx.fillText.bind(ctx);
      let frame,labels=[];
      ctx.fillText=(label,...args)=>{labels.push(Number(label));fill(label,...args);};
      const request=window.requestAnimationFrame,cancel=window.cancelAnimationFrame;
      let observer;
      const Observer=window.ResizeObserver;
      try {
        window.requestAnimationFrame=fn=>{frame=fn;return 1;};
        window.cancelAnimationFrame=()=>{};
        window.ResizeObserver=class extends Observer {
          constructor(fn){super(fn);observer=this;}
        };
        const draw=DiceStage.attach(canvas);
        const seen=[];
        for(let n=65;n<=100;n++) {
          const result=Combat.resolve({formula:'d'+n},{draw:()=>n-1});
          draw(result,'full');
          const now=performance.now();
          frame(now+130);frame(now+490);labels=[];
          frame(now+1100);
          if(labels.includes(n)) seen.push(n);
        }
        return seen;
      } finally {
        observer?.disconnect();
        window.requestAnimationFrame=request;
        window.cancelAnimationFrame=cancel;
        window.ResizeObserver=Observer;
        canvas.remove();
      }
    });
    assert.deepEqual(rendered,Array.from({length:36},(_,i)=>65+i));
    console.log('Animated d65 through d100, highest face, and percentile display settings passed.');
    await click('#settings');
    await p.selectOption('#speed','instant');
    await close();
    for (const sides of [4,6,8,10,12,20,100]) {
      await click('[data-die="'+sides+'"]');
      await click('#roll');
      const value=Number(await read('#latest b'));
      assert.ok(value>=1&&value<=sides);
      await p.waitForTimeout(40);
    }
    await click('#reset');
    await fill('#quantity','3');
    await fill('#modifier','-2');
    assert.equal(await p.inputValue('#formula'),'3d20 - 2');
    await fill('#formula','4d6kh3 + 1d8 + 3');
    await p.press('#formula','Enter');
    await click('#latest');
    assert.equal(await p.locator('.resultRow s').count(),1);
    await close();
    await click('#profiles');
    await fill('#query','infan');
    await p.press('#query','Enter');
    assert.match(await read('#switch'),/Infantry/);
    await fill('#units','12');
    await fill('#ac','18');
    await click('[data-mode="advantage"]');
    await click('[data-roll="0"]');
    await click('#latest');
    assert.equal(await p.locator('.resultRow').count(),12);
    assert.equal(await p.locator('.resultRow .faces s').count(),12);
    await close();
    await click('#profiles');
    await click('#create');
    await fill('[name="name"]','Test Guard');
    await fill('[name="role"]','West Gate');
    await click('#more');
    await fill('[name="r2name"]','Shortsword');
    await fill('[name="r2formula"]','2d6 + 7');
    await fill('[name="r2repeat"]','2');
    await click('#editor button[type="submit"]');
    assert.match(await read('#switch'),/Test Guard/);
    await p.reload();
    assert.match(await read('#actions'),/Shortsword/);
    await fill('#units','30');
    await click('[data-roll="2"]');
    await click('[data-view="0"]');
    assert.match(await read('#pages'),/1 \/ 3/);
    await click('#next');
    await click('#next');
    assert.equal(await p.locator('.resultRow').count(),10);
    assert.match(await read('#rowList'),/#30\.2/);
    await close();
    await click('#edit');
    await fill('[name="role"]','East Gate');
    await click('#editor button[type="submit"]');
    await click('#profiles');
    const download=p.waitForEvent('download');
    await click('#export');
    const data=await fs.readFile(await (await download).path());
    const all=JSON.parse(data.toString());
    assert.equal(all.profiles.length,3);
    assert.equal(all.profiles[2].role,'East Gate');
    assert.equal(all.profiles[2].rolls[2].repeat,2);
    const upload=buffer=>p.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer});
    await upload(Buffer.from('[{"name":"Ignored"},{"name":""}]'));
    await p.waitForSelector('#error:not(:empty)');
    assert.equal(await p.locator('.person').count(),3);
    await upload(data);
    await p.waitForSelector('#dialog',{state:'hidden'});
    await click('#profiles');
    assert.equal(await p.locator('.person').count(),6);
    await close();
    await click('#edit');
    await click('#remove');
    await click('#confirm');
    await click('#profiles');
    assert.equal(await p.locator('.person').count(),5);
    await close();
    console.log('Rolls, NPC switching, edit, reload, multiattack, pagination, export and import passed.');
    for(const width of [320,375,390,520,719,721,768,901,920,1024,1280,1440,1920,2560]) {
      await p.setViewportSize({width,height:width>1600?1080:780});
      const overflow=await p.evaluate(()=>[...document.querySelectorAll('body, .card, #modes button, #dice, .step, .line, .tabs, #rollForm')].filter(n=>n.scrollWidth>n.clientWidth+2||n.matches('.card')&&n.scrollHeight>n.clientHeight+2).map(n=>n.id||n.className||n.innerText));
      assert.deepEqual(overflow,[],'Overflow at '+width+'px on '+overflow.join(', '));
    }
    await p.setViewportSize({width:390,height:844});
    await click('#profiles');
    await click('[data-index="1"]');
    assert.equal(await p.inputValue('#units'),'1');
    await click('[aria-label="Add unit"]');
    await p.keyboard.press('/');
    await click('[data-index="0"]');
    assert.equal(await p.inputValue('#units'),'1');
    await p.keyboard.press('/');
    await click('[data-index="1"]');
    assert.equal(await p.inputValue('#units'),'2');
    await click('#addAction');
    assert.equal(await p.evaluate(()=>document.getElementById('dialog').scrollWidth<=document.getElementById('dialog').clientWidth),true);
    await close();
    await click('#clear');
    await click('#confirm');
    assert.match(await read('#history'),/No rolls yet/);
    assert.deepEqual(errors,[]);
    console.log('Responsive layouts and mobile controls passed.');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
