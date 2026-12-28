// Run with Node 18 or later. These are consistency checks, not a held-out benchmark.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');

// The public pageview must stay independent of user input and URL contents.
const pageview = new Function('location', 'navigator', 'fetch',
  readFileSync(join(__dirname, 'pageview.js'), 'utf8'));
const requests = [];
const collect = async (url, options) => requests.push({url, options});
const site = 'https://lossy.problem-industries.com';
for (const url of ['file:///index.html', 'http://localhost:8096/', 'https://preview.example.org/',
                   site + '/?preview=1', site + '/health']) {
  pageview(new URL(url), {}, collect);
}
pageview(new URL(site), {doNotTrack: '1'}, collect);
pageview(new URL(site), {globalPrivacyControl: true}, collect);
assert.equal(requests.length, 0);
pageview(new URL(site + '/?text=private#artwork'), {}, collect);
assert.equal(requests.length, 1);
const [{url, options}] = requests;
assert.equal(url, 'https://wa.pi-web-system.online/api/send');
assert.equal(options.method, 'POST');
assert.equal(options.credentials, 'omit');
assert.equal(options.referrerPolicy, 'no-referrer');
assert.deepEqual(JSON.parse(options.body), {
  type: 'event',
  payload: {
    website: '70448ccf-c077-416f-a161-d89bd11c626b',
    hostname: 'lossy.problem-industries.com',
    url: '/lossy-memory/',
    title: 'Lossy Memory | Problem Industries'
  }
});
pageview(new URL(site + '/index.html?seed=123#private'), {}, collect);
assert.equal(requests.length, 2);
assert.equal(requests[1].options.body, options.body);
console.log('Pageview payload, production origin and privacy opt-outs passed.');

const code = ['model.js','engine.js'].map(name=>readFileSync(join(__dirname,name),'utf8')).join('\n');
const { engine, keys } = new Function(code+'\nreturn {engine:createEngine(handwriting), keys:Object.keys(handwriting.classes)}')();
const {generate, raster, steps, guesses} = engine;

for(const key of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') assert(engine.has(key));
const first = generate('L',0,1842);
assert.deepEqual(first, generate('L',0,1842));
assert.notDeepEqual(first[steps], generate('L',1,1842)[steps]);
assert.notDeepEqual(first[steps], generate('L',0,28)[steps]);
assert.equal(guesses(first[0],0)[0].p,1/keys.length);

let readBack=0;
for(const [i,c] of keys.entries()){
  const path = generate(c,i,1842);
  assert.equal(path.length,steps+1);
  for(const frame of path) assert(frame.every(Number.isFinite));
  const result=raster(path[steps]);
  assert.equal(result.length,engine.W*engine.H);
  assert(Math.max(...result)>.39, 'No visible ink for '+c);
  if(guesses(path[steps],steps)[0].key===c) readBack++;
}
console.log('Seed and trajectory checks passed. Model read back '+readBack+' of its own '+keys.length+' generated samples.');

// Early stops are uniform over integer offsets, and monotone for a fixed seed.
const stopAt=(i,amount,seed=1842)=>engine.stopStep('L',i,seed,amount);
for(let amount=0;amount<=steps;amount++){
  const seen=new Set();
  for(let i=0;i<512;i++){
    const end=stopAt(i,amount);
    assert(end>=steps-amount && end<=steps);
    assert.equal(end,stopAt(i,amount));
    if(amount>0) assert(end<=stopAt(i,amount-1));
    seen.add(end);
  }
  assert.equal(seen.size,amount+1);
}
assert.notDeepEqual(keys.map((_,i)=>stopAt(i,12)),keys.map((_,i)=>stopAt(i,12,52)));
console.log('Early stops passed bounds, repeatability, per-position and monotonicity checks.');

const formats = new Function(readFileSync(join(__dirname,'formats.js'),'utf8')+
  '\nreturn {gifWriter,solidPath,halftonePath,inkRuns}')();
const ring=(x,y)=>1-Math.abs(Math.hypot(x-5,y-5)-3);
const contour=formats.solidPath(ring,10,10);
assert.equal(contour.match(/Z/g).length,2);
assert(!contour.includes('NaN'));
assert(formats.halftonePath(ring,10,10).includes('A'));
const pixels=new Uint8Array(12);
pixels[3]=pixels[7]=255;
assert.equal(formats.inkRuns({width:3,height:1,getContext:()=>({getImageData:()=>({data:pixels})})}),'M0 0h2v1h-2Z');

async function checkAnimation(){
  const palette=formats.gifWriter(3,1,[252,108,58],false,[16,30,40]);
  palette.frame(Uint8Array.of(0,0,0,0, 0,0,0,128, 0,0,0,255),20);
  const data=Buffer.from(await palette.blob().arrayBuffer());
  const entry=i=>[...data.subarray(13+3*i,16+3*i)];
  assert.deepEqual(entry(0),[16,30,40]);
  assert.deepEqual(entry(128),[134,69,49]);
  assert.deepEqual(entry(255),[252,108,58]);
  const gif=formats.gifWriter(12,10,[20,30,40],true);
  const rgba=new Uint8Array(12*10*4);
  for(let i=0;i<20;i++) {
    rgba[4*i+3]=255;
    gif.frame(rgba,20);
  }
  const bytes=Buffer.from(await gif.blob().arrayBuffer());
  assert.equal(bytes.subarray(0,6).toString(),'GIF89a');
  assert.equal(bytes.at(-1),0x3b);
  assert(bytes.includes('NETSCAPE2.0'));
  assert.equal(bytes.toString('hex').split('21f90409140000002c').length-1,20);
  console.log('Vector contours, ink runs and 20-frame GIF structure passed.');
}
checkAnimation().catch(error=>{console.error(error);process.exitCode=1});

const sans = new Function(readFileSync(join(__dirname,'sans.js'),'utf8')+
  '\nreturn sansModels')();
const make = new Function(code+'\nreturn createEngine')();
const generated = new Set();
for (const [id,model] of Object.entries(sans)) {
  assert.deepEqual(Object.keys(model.classes),keys);
  assert.equal(model.samplesPerClass,384);
  assert.equal(model.families.length,id==='mixed'?12:1);
  const sampler = make(model);
  let empty=[];
  for(const [i,c] of keys.entries()){
    const fonts=model.previewFonts[c];
    assert.equal(fonts.length,6);
    assert(fonts.every(name=>model.families.includes(name)));
    assert.equal(new Set(fonts).size,id==='mixed'?6:1);
    const field=sampler.raster(sampler.generate(c,i,1842)[steps]);
    assert(field.every(Number.isFinite));
    if(Math.max(...field)<.39) empty.push(c);
    if(c==='A') generated.add(field.join(','));
  }
  console.log(id,keys.length,'classes checked. Blank samples:',empty);
  assert.equal(empty.length,0);
}
assert.equal(generated.size,4);

const datasets = new Function(readFileSync(join(__dirname,'datasets.js'),'utf8')+
  '\nreturn datasetModels')();
for (const [id,size] of Object.entries({isgl:62,az:26,uci:83})) {
  const model=datasets[id];
  const native=Object.keys(model.classes);
  assert.equal(native.length,size);
  const total=Object.values(model.counts).reduce((a,b)=>a+b,0);
  if(id==='az') assert.equal(total,26624);
  if(id==='isgl') assert.equal(total,7985);
  const sampler=make(model);
  for(const [i,c] of native.entries()) {
    assert(model.counts[c]>model.rank);
    assert(model.previews[c].startsWith('iVBOR'));
    if(id==='uci') assert.equal(model.previewFonts[c].length,6);
    const sample=sampler.raster(sampler.generate(c,i,1842)[steps]);
    assert(sample.every(Number.isFinite));
    assert(Math.max(...sample)>.39,'No ink for '+id+' '+c);
  }
  console.log(id,size,'dataset classes checked,',total,'training images.');
}

// Check actual binary records at all slider stops, including the scale and
// variance headers. The original model is the reference for the left edge.
const {pack,source}=new Function(code+'\nreturn {pack:packModel,source:handwriting}')();
const single={...source,classes:{A:source.classes.A}};
let previousSize=Infinity;
for(let amount=0;amount<=100;amount++){
  const {indices,rank,records}=pack(single,amount);
  const bytes=records.get('A');
  assert.equal(bytes.byteLength,indices.length*(rank+1)+4*(rank*2+1));
  assert(bytes.byteLength<previousSize);
  if(!amount) assert.deepEqual(Buffer.from(bytes),Buffer.from(single.classes.A,'base64'));
  previousSize=bytes.byteLength;
}
assert.equal(previousSize,16);
for(const data of [source,...Object.values(sans),...Object.values(datasets)]){
  const full=make(data), original=full.generate('A',1,1842);
  assert.equal(full.bytesPerCharacter,2596);
  for(const amount of [50,80,100]){
    const compact=make(data,amount), path=compact.generate('A',1,1842);
    const {indices,records}=pack(data,amount);
    assert.equal(compact.bytesPerCharacter,records.get('A').byteLength);
    assert.deepEqual(path[0],Float32Array.from(indices,i=>original[0][i]));
    assert.equal(path[steps].length,indices.length);
    assert(compact.raster(path[steps]).every(Number.isFinite));
    assert(compact.guesses(path[steps],steps).every(x=>Number.isFinite(x.p)));
    assert.notDeepEqual(compact.raster(path[steps]),full.raster(original[steps]));
  }
}
console.log('All 101 compression settings and all eight model families passed.');
