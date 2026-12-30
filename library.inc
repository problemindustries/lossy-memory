// The release builder supplies VERSION and MODELS and wraps this file in a closure.
const modelBase=new URL('/'+VERSION+'/models/',document.currentScript.src);
const sources=new Map(), latest=new WeakMap();

function load(id) {
  if(!MODELS.includes(id)) throw new RangeError('Unknown model. Choose '+MODELS.join(', '));
  if(!sources.has(id)) {
    const url=new URL(id+'.json',modelBase);
    const pending=fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'})
      .then(response=>{
        if(!response.ok) throw new Error('Cannot load '+id+' ('+response.status+')');
        return response.json();
      })
      .then(source=>({source}))
      .catch(error=>{sources.delete(id);throw error});
    sources.set(id,pending);
  }
  return sources.get(id);
}

function checkColor(color) {
  if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))
    throw new TypeError('Expected a six-digit hex color such as #eb412c');
  return color;
}

async function render(target,options={}) {
  const canvas=typeof target==='string'?document.querySelector(target):target;
  if(!canvas||canvas.localName!=='canvas') throw new TypeError('Expected a canvas or its selector');
  const {text,model='original',texture='grain',color='#eb412c',background=null,keepWords=true}=options;
  if(typeof text!=='string'||text.length>160) throw new TypeError('Expected text of up to 160 characters');
  const style=['Grain','Solid','Pixel','Dots'].find(s=>s.toLowerCase()===String(texture).toLowerCase());
  if(!style) throw new RangeError('Unknown texture. Choose grain, solid, pixel or dots');
  function number(key,fallback,min,max) {
    const value=options[key]??fallback;
    if(!Number.isInteger(value)||value<min||value>max) throw new RangeError(key+' must be an integer from '+min+' to '+max);
    return value;
  }
  const compression=number('compression',0,0,100);
  const settings={text:prepareText(text,model),mode:'text',style,keepWords,
    ink:checkColor(color),background:background===null?null:checkColor(background),
    seed:number('seed',1842,0,999999999),step:number('step',24,0,24),early:number('early',0,0,24),
    variation:number('variation',50,0,100)/50,weight:number('weight',50,0,100),spacing:number('spacing',0,-20,40)};
  const request={};
  latest.set(canvas,request);
  const entry=await load(model);
  // A slow first download must never replace a more recent edit.
  if(latest.get(canvas)!==request) return canvas;
  if(entry.engine?.compression!==compression) entry.engine=rendererEngine(model,entry.source,compression);
  drawText(canvas,canvas.width,canvas.height,{...settings,engine:entry.engine});
  return canvas;
}
globalThis.LossyMemory=Object.freeze({version:VERSION,models:Object.freeze(MODELS),render,
  async preload(model='original'){await load(model)}});
