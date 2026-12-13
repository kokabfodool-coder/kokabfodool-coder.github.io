// Keep the active round and its controls together as prompts and feedback change.
export function gameScreen(board,result,map){
  const root=document.documentElement;
  root.classList.add('game-open');
  const shell=board.closest('.game-shell');
  const sound=shell.querySelector('.game-sound-bar');
  let current, returnY=0;
  function fit(){
    if(!current)return;
    const available=shell.clientHeight-sound.offsetHeight-14;
    const scale=Math.min(1,available/Math.max(1,current.offsetHeight),
      (shell.clientWidth-12)/Math.max(1,current.scrollWidth));
    current.style.setProperty('--round-size',String(Math.max(.01,scale)));
  }
  const observer=new ResizeObserver(fit);
  for(const element of [shell,sound,board,result])observer.observe(element);
  window.addEventListener('resize',fit);
  window.addEventListener('pageshow',fit);
  return panel=>{
    if(panel===map){
      if(current){
        current=null;
        root.classList.remove('playing-round');
        window.scrollTo({top:returnY,behavior:'instant'});
      }
      return;
    }
    if(!current)returnY=window.scrollY;
    current=panel;
    root.classList.add('playing-round');
    fit();
  };
}
