(() => {
'use strict';
// Menandai setiap penyebutan "Petaviyo" yang tampil, termasuk bagian yang dirender ulang saat navigasi.
function paintBrand(root){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(node){
  const parent=node.parentElement;
  if(!parent||parent.closest('script,style,textarea,input,svg,.brand,.admin-logo,.city-brand,.petaviyo-word,[contenteditable]'))return NodeFilter.FILTER_REJECT;
  return /petaviyo/i.test(node.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
 }});
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(node=>{const value=node.nodeValue;const re=/petaviyo/gi;let match,last=0;const fragment=document.createDocumentFragment();
  while((match=re.exec(value))){fragment.append(document.createTextNode(value.slice(last,match.index)));const word=document.createElement('span');word.className='petaviyo-word';word.textContent=match[0];fragment.append(word);last=re.lastIndex;}
  fragment.append(document.createTextNode(value.slice(last)));node.replaceWith(fragment);
 });
}
let queued=false;const observer=new MutationObserver(records=>{if(queued||!records.some(r=>r.type==='characterData'||r.addedNodes.length))return;queued=true;requestAnimationFrame(()=>{queued=false;paintBrand(document.body);});});
paintBrand(document.body);observer.observe(document.body,{subtree:true,childList:true,characterData:true});
})();
