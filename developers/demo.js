'use strict';
const byId=id=>document.getElementById(id);
let seed=1842;
byId('version').textContent=LossyMemory.version;
async function update() {
  const options={text:byId('words').value,model:byId('model').value,texture:byId('texture').value,
    color:'#eb412c',background:'#f4f2ed',seed};
  const version=byId('pinned').checked?LossyMemory.version+'/':'';
  const json=JSON.stringify(options,null,2).replaceAll('<','\\u003c');
  const label=options.text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  byId('snippet').textContent=`<script src="https://lossy.problem-industries.com/${version}lossy-memory.js" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
<canvas id="title" width="1440" height="440" role="img" aria-label="${label}" style="width:100%;height:auto"></canvas>
<script>
LossyMemory.render('#title', ${json})
</script>`;
  byId('title').setAttribute('aria-label',options.text);
  byId('copyCode').textContent='Copy HTML';
  byId('error').hidden=true;
  try { await LossyMemory.render('#title',options) }
  catch { byId('error').hidden=false }
}
for(const id of ['words','model','texture','pinned']) byId(id).oninput=update;
byId('shuffle').onclick=()=>{seed=Math.floor(Math.random()*1e9);update()};
byId('copyCode').onclick=async()=>{
  try {
    await navigator.clipboard.writeText(byId('snippet').textContent);
    byId('copyCode').textContent='Copied';
  } catch {
    window.getSelection().selectAllChildren(byId('snippet'));
    byId('copyCode').textContent='Selected';
  }
};
update();
