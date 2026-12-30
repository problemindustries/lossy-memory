'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join}=require('node:path');
const read=file=>fs.readFileSync(join(__dirname,file),'utf8');
const version=process.argv[2]||'v1.1.0';
const publicJS=read('dist/lossy-memory.js');
assert.equal(publicJS,read('dist/'+version+'/lossy-memory.js'));
assert(!/umami|pageview|previews|localStorage|sendBeacon/i.test(publicJS));
const {rendererEngine,prepareText,layoutText,createEngine}=new Function(
  read('engine.js')+read('renderer.js')+';return {rendererEngine,prepareText,layoutText,createEngine}')();
const phrase='~  △ Ⰰ  o\u031b\u0323  ₭  ~';
const list=['original','az','uci','isgl','oswald','nunito','inter','mixed'];
const payloads={}, fingerprints=new Set();
for(const id of list) {
  const data=payloads[id]=JSON.parse(read('dist/'+version+'/models/'+id+'.json'));
  assert(!data.previews);
  const text=prepareText(phrase,id);
  assert.equal(text,prepareText(phrase.normalize('NFC'),id));
  for(const compression of [0,55,100]) {
    const engine=rendererEngine(id,data,compression);
    const items=layoutText(300,400,{engine,text,spacing:0,keepWords:true});
    assert.equal(items.map(a=>a.c).join(''),'~△Ⰰợ₭~');
    assert.equal(new Set(items.map(a=>a.y)).size,1);
    for(const {c,index} of items) {
      const field=engine.raster(engine.generate(c,index,1842)[24]);
      assert(field.every(Number.isFinite));
      if(!compression) assert(field.some(x=>x>.39));
    }
    const before=createEngine(data,compression);
    if(id!=='az') assert.deepEqual(engine.generate('A',1,1842),before.generate('A',1,1842));
    else assert.equal(prepareText('aợ',id),'Aợ');
  }
  fingerprints.add(data.symbols['ợ']);
}
assert.equal(fingerprints.size,8);

async function verifyEmbed() {
  const canvas={localName:'canvas',width:320,height:200,getContext:()=>context};
  const context={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},
    drawImage(){draws++},fillRect(){}};
  const calls=[];
  let draws=0;
  const fetch=async (url,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(url.origin,'https://type.example');
    const id=url.pathname.split('/').pop().split('.')[0];
    assert.equal(url.pathname,'/'+version+'/models/'+id+'.json');
    assert(!url.search);
    calls.push(id);
    return {ok:true,json:async()=>payloads[id]};
  };
  const doc={currentScript:{src:'https://type.example/lossy-memory.js'},
    querySelector:()=>canvas,createElement:()=>canvas};
  const api={};
  new Function('document','fetch','globalThis',publicJS)(doc,fetch,api);
  const lib=api.LossyMemory;
  assert.equal(lib.version,version);
  assert.deepEqual([...lib.models].sort(),list.sort());
  assert.equal(calls.length,0);
  await Promise.all([lib.preload(),lib.render('#art',{text:phrase})]);
  assert.deepEqual(calls,['original']);
  assert.equal(draws,6);
  await Promise.all([lib.render(canvas,{text:'older',model:'mixed'}),lib.render(canvas,{text:'A'})]);
  assert.equal(draws,7);
  await assert.rejects(lib.render(canvas,{text:'a',model:'../invalid'}),RangeError);
  assert.equal(calls.length,2);
  console.log('Library, lazy loading, concurrent renders and supplemental glyphs passed.');
}
verifyEmbed().catch(error=>{console.error(error);process.exitCode=1});
