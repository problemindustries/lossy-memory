'use strict';
// Shared by the studio, its exports and the public canvas library.
const W=24, H=32, steps=24;
function rendererEngine(id,source,compression) {
  const classes={...source.classes};
  if(id==='az') for(const c of Object.keys(classes)) if(/[a-z]/.test(c)) delete classes[c];
  // Keep the original posterior (and therefore old seeded artwork) unchanged.
  const base=createEngine({...source,classes},compression);
  const extra=createEngine({...source,classes:source.symbols},compression);
  const select=c=>extra.has(c)?extra:base;
  return {...base, has:c=>select(c).has(c),
    generate:(c,index,seed)=>select(c).generate(c,index,seed),
    guesses:(x,step,c)=>select(c).guesses(x,step)};
}

const clamp = x => Math.min(1,Math.max(0,x));
const rgb = hex => [1,3,5].map(k=>parseInt(hex.slice(k,k+2),16));

function cachedGlyph(glyphs,engine,c,index,seed) {
  const id=index+'|'+c;
  if(!glyphs.has(id)) glyphs.set(id,{frames:engine.generate(c,index,seed),index});
  return glyphs.get(id);
}

function coefficients(g,step,variation) {
  const x = g.frames[step], t=step/steps;
  // Interpolate about the learned class mean. Cache the full trajectory once per seed.
  if(variation===1) return x;
  const mean = g.frames.mean;
  return Float32Array.from(x,(v,i)=>v+(v-t*mean[i])*(variation-1)*t);
}

function inkField(field,weight) {
  const at=(x,y)=>x<0||x>=W||y<0||y>=H?0:field[y*W+x];
  function density(x,y) {
    const i=Math.floor(x), j=Math.floor(y), u=x-i,v=y-j;
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
  }
  const threshold=.39-(weight-50)*.0053;
  return (x,y)=>density(x-.5,y-.5)-threshold;
}

// Texture is applied to the generated density, never to a typeset font.
function stamp(engine,field, kind, color, weight, salt, detail) {
  const tile=document.createElement('canvas');
  const units=kind==='Pixel'?1:detail;
  const w=tile.width=W*units, h=tile.height=H*units;
  const ctx=tile.getContext('2d'), [r,g,b]=rgb(color);
  const image=ctx.createImageData(w,h), data=image.data;
  const random=engine.random(salt);
  const sample=inkField(field,weight);
  for(let y=0,p=0;y<h;y++) for(let x=0;x<w;x++,p+=4) {
    const u=(x+.5)/units-.5,v=(y+.5)/units-.5;
    let a;
    if(kind==='Dots') {
      const pitch=.88, cx=Math.round(u/pitch)*pitch,cy=Math.round(v/pitch)*pitch;
      const radius=.56*Math.sqrt(clamp((sample(cx+.5,cy+.5)+.24)*1.45));
      a=radius===0?0:clamp((radius-Math.hypot(u-cx,v-cy))*units+.5);
    } else {
      const value=sample(u+.5,v+.5);
      if(kind==='Grain') {
        const d=clamp((value+.28)*1.6);
        const chance=d*d*(3-2*d);
        const point=random(), opacity=.81+.19*random();
        a=chance>point?opacity:0;
      } else if(kind==='Pixel') a=value>0?1:0;
      else a=clamp(value*units*3+.5);
    }
    data[p]=r;data[p+1]=g;data[p+2]=b;data[p+3]=255*a;
  }
  ctx.putImageData(image,0,0);
  return tile;
}

const normalize = s => s.normalize('NFC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/\t/g,' ');
function prepareText(input,modelId) {
  const text=normalize(input);
  return modelId==='az'?text.replace(/[a-z]/g,c=>c.toUpperCase()):text;
}
function layoutText(width,height,{engine,text,spacing,keepWords,mode}) {
  const space=spacing*.22;
  const advance = c => (mode==='set'?23:c===' '?12:"il.,:;!'".includes(c)?11:'ftjr()'.includes(c)?16:'MWw@m'.includes(c)?24:21.7)+space;
  let index=0;
  const lines=text.split('\n').map(line=>Array.from(line,c=>{
    const item={c,advance:advance(c),index:index++};
    return item;
  }));
  function wrap(limit) {
    const rows=[];
    for(const line of lines) {
      let row=[], length=0, gap=-1;
      for(const item of line) {
        if(item.c===' ') gap=row.length;
        // Let an oversized word widen the row. The shared scale below fits it to the canvas.
        if(length+item.advance>limit && row.length && (gap>0 || !keepWords)) {
          if(gap>0) {
            rows.push(row.slice(0,gap));
            row=row.slice(gap+1);
          } else {rows.push(row);row=[]}
          length=row.reduce((n,a)=>n+a.advance,0);
          gap=-1;
          if(item.c===' ') continue;
        }
        row.push(item);
        length+=item.advance;
      }
      rows.push(row);
    }
    return rows;
  }
  const rowHeight=mode==='set'?31:29;
  const measure=row=>row.reduce((n,a)=>n+a.advance,0);
  const total=lines.reduce((n,row)=>n+measure(row),0);
  const singleLine=text.replace(/ /g,'')==='~△Ⰰợ₭~';
  const limit=mode==='set'||singleLine?Infinity:Math.max(170,Math.sqrt(total*rowHeight*width/height)*1.21);
  const rows=wrap(limit);
  const scale=Math.min(width*.91/(Math.max(...rows.map(measure))+4), height*.90/(rows.length*rowHeight));
  const result=[];
  rows.forEach((row,j)=>{
    let x=(width-measure(row)*scale)/2;
    const desc=row.some(a=>'gjpqy'.includes(a.c));
    const y=height/2+(j-(rows.length-1)/2)*rowHeight*scale-(desc?15.6:13.6)*scale;
    for(const {c,index,advance} of row) {
      if(engine.has(c)) result.push({c,index,x:x+(advance-W)*scale/2,y,w:W*scale,h:H*scale});
      x+=advance*scale;
    }
  });
  return result;
}

function drawText(canvas,width,height,options,glyphs=new Map()) {
  const {engine,ink,background,style,weight,variation,seed,early}=options;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=style!=='Pixel';
  ctx.imageSmoothingQuality='high';
  if(background) {ctx.fillStyle=background;ctx.fillRect(0,0,width,height)}
  const items=layoutText(width,height,options);
  for (const {c,index,x,y,w,h} of items) {
    const g=cachedGlyph(glyphs,engine,c,index,seed);
    const step=Math.min(options.step,engine.stopStep(c,index,seed,early));
    const detail=style==='Grain'?13:Math.max(5,Math.min(36,Math.ceil(w/W)));
    const key=[step,variation,ink,style,weight,detail].join(':');
    if(key!==g.key) {
      const field=engine.raster(coefficients(g,step,variation));
      g.tile=stamp(engine,field,style,ink,weight,seed^Math.imul(index+1,81239),detail);
      g.key=key;
    }
    ctx.drawImage(g.tile,x,y,w,h);
  }
  return items;
}
