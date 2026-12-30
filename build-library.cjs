'use strict';
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
process.chdir(__dirname);

const version=process.argv[2]||'v1.1.0';
const semver=/^v\d+\.\d+\.\d+$/;
if(!semver.test(version)) throw new Error('Expected a release tag, e.g. v1.1.0');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024});

// Rebuild pinned files from the original release sources. Never run code from other tags.
function build(tag,current) {
  const read=file=>current?fs.readFileSync(file,'utf8'):git('show',tag+':'+file);
  const data=file=>{
    const js=read(file);
    return JSON.parse(js.slice(js.indexOf('{'),js.lastIndexOf('}')+1));
  };
  const original=data('model.js');
  const models={original,...data('sans.js'),...data('datasets.js')};
  const symbols=data('symbols.js');
  const dir=path.join('dist',tag);
  fs.mkdirSync(path.join(dir,'models'),{recursive:true});
  for(const [id,{width,height,rank,classes}] of Object.entries(models)) {
    if(!/^[a-z]+$/.test(id)) throw new Error('Invalid model id');
    const source={width,height,rank,classes:{...original.classes,...classes},symbols:symbols[id].classes};
    fs.writeFileSync(path.join(dir,'models',id+'.json'),JSON.stringify(source));
  }
  // The host document may use a legacy encoding. Force UTF-8 for Unicode literals.
  const js='\ufeff'+[
    '/*! '+read('LICENSE').trim(),
    'Model credits and licenses: https://github.com/problemindustries/lossy-memory#license-and-credits */',
    "(()=>{ 'use strict';",
    'const VERSION='+JSON.stringify(tag)+', MODELS='+JSON.stringify(Object.keys(models))+';',
    read('engine.js'),read('renderer.js'),read('library.inc'), '})();\n'
  ].join('\n');
  fs.writeFileSync(path.join(dir,'lossy-memory.js'),js);
  if(current) fs.writeFileSync('dist/lossy-memory.js',js);
}
build(version,true);
if(process.argv.includes('--history')) {
  for(const tag of git('tag','--merged','HEAD','--list','v*').trim().split('\n')) {
    if(semver.test(tag)&&tag!==version&&git('ls-tree','--name-only',tag,'library.inc').trim()) build(tag,false);
  }
}
