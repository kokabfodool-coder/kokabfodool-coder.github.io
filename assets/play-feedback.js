// Device preferences are independent of explorer scores and saved rounds.
export const settings = {motion:'fudool-preference-reduce-motion', touch:'fudool-haptics-v1'};
export function enabled(key){
  try { return localStorage.getItem(key)==='1'; } catch { return false; }
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function canMove(){
  return !reduced.matches && !document.documentElement.hasAttribute('data-quiet-play') && !document.hidden;
}
export function touch(){
  if(!enabled(settings.touch))return;
  try {
    if(window.FudoolDevice?.tick) window.FudoolDevice.tick();
    else navigator.vibrate?.(14);
  } catch {} // Unsupported devices keep visual feedback.
}
const playing=new Map();
export function animatePlay(node, frames, duration=240){
  if(!node?.animate || !canMove())return;
  playing.get(node)?.cancel();
  const animation=node.animate(frames,{duration,easing:'ease-out'});
  playing.set(node,animation);
  animation.oncancel=animation.onfinish=()=>{
    if(playing.get(node)===animation)playing.delete(node);
  };
}
function clearPlay(){
  for(const animation of playing.values())animation.cancel();
  playing.clear();
  document.querySelectorAll('.play-flight').forEach(node=>node.remove());
}
export function setupPlay(board){
  board.classList.add('play-pilot');
  const sync=()=>{
    document.documentElement.toggleAttribute('data-quiet-play',enabled(settings.motion)||reduced.matches);
    if(!canMove())clearPlay();
  };
  sync();
  reduced.addEventListener?.('change',sync);
  window.addEventListener('pageshow',sync);
  window.addEventListener('storage',sync);
  window.addEventListener('pagehide',clearPlay);
  document.addEventListener('visibilitychange',sync);
  board.addEventListener('click',event=>{
    if(event.target.closest('[data-level-menu],[data-next],[data-drive-next]'))clearPlay();
  });
}
export function respond(node,correct){
  touch();
  animatePlay(node,correct
    ? [{scale:'.94'},{scale:'1.055'},{scale:'1'}]
    : [{translate:'0'},{translate:'-4px'},{translate:'4px'},{translate:'0'}]);
  if(!correct || !canMove() || !node?.animate)return;
  const box=node.getBoundingClientRect();
  for(const side of [-1,0,1]){
    const spark=document.createElement('i');
    spark.className='play-flight';
    spark.setAttribute('aria-hidden','true');
    spark.style.left=box.left+box.width/2-9+'px';
    spark.style.top=box.top+8+'px';
    document.body.append(spark);
    const flight=spark.animate([{transform:'scale(.3)',opacity:0},{opacity:1,offset:.25},
      {transform:'translate('+side*38+'px,'+(side?-37:-60)+'px) rotate(50deg)',opacity:0}],
      {duration:540,easing:'ease-out'});
    flight.onfinish=flight.oncancel=()=>spark.remove();
  }
}
export function collect(token,counter){
  touch();
  animatePlay(counter,[{scale:'1'},{scale:'1.2'},{scale:'1'}]);
  if(!canMove()||!token.animate||!token.dataset.counted)return;
  const start=token.getBoundingClientRect(), end=counter.getBoundingClientRect();
  const icon=token.querySelector('.fudool-art')?.cloneNode(true);
  if(!icon)return;
  icon.classList.add('play-flight');
  icon.setAttribute('aria-hidden','true');
  Object.assign(icon.style,{left:start.left+'px',top:start.top+'px',width:start.width+'px',height:start.height+'px'});
  document.body.append(icon);
  const dx=end.left+end.width/2-start.left-start.width/2;
  const dy=end.top+end.height/2-start.top-start.height/2;
  const flight=icon.animate([{transform:'translate(0,0)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.24)',opacity:.15}],{duration:330,easing:'ease-in'});
  flight.onfinish=flight.oncancel=()=>icon.remove();
}
