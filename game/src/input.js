export function createInput(onCommand) {
  const keys=new Set();
  let nitroPressed=false;
  const driving=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyN','Space','ShiftLeft','ShiftRight'];
  window.addEventListener('keydown',e=>{
    const control=e.target.closest?.('button,select');
    if(control && !control.closest('[hidden]') && (e.code==='Enter'||e.code==='Space'||control.tagName==='SELECT'))return;
    if(driving.includes(e.code)){e.preventDefault();keys.add(e.code);}
    if(e.code==='KeyN'&&!e.repeat)nitroPressed=true;
    if(!e.repeat)onCommand(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  function clear(){keys.clear();nitroPressed=false;}
  window.addEventListener('blur',clear);
  const held=(a,b)=>keys.has(a)||keys.has(b);
  return {drive(){
    const nitro=nitroPressed;nitroPressed=false;
    return {steer:Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft')),
      throttle:Number(held('KeyW','ArrowUp')),brake:held('KeyS','ArrowDown'),nitro,
      drift:keys.has('Space')||held('ShiftLeft','ShiftRight')};
  },clear};
}

