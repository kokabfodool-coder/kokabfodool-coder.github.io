import {pathsForGame} from './game-age-paths.js?v=6';

// The level number displayed by the game is the only input from a round.
// Never inspect a prompt, the options, solutions, storage or input events.
const chapters = ['hills','dunes','sea','orbit'];
const svgNS='http://www.w3.org/2000/svg';
function connect(trail) {
  let svg = trail.querySelector('.voyage-path');
  if (!svg) {
    svg=document.createElementNS(svgNS,'svg');
    svg.classList.add('voyage-path');
    svg.setAttribute('aria-hidden','true');
    trail.append(svg);
  }
  if (!trail.offsetWidth) return;
  const rect=trail.getBoundingClientRect();
  const nodes=[...trail.querySelectorAll('.reward-level-orb')].map(dot=>{
    const r=dot.getBoundingClientRect();
    return [Math.round(r.x+r.width/2-rect.x),Math.round(r.y+r.height/2-rect.y)];
  });
  let d='';
  nodes.forEach(([x,y],i)=>{
    if(!i){d='M'+x+' '+y;return}
    const [a,b]=nodes[i-1];
    if(Math.abs(b-y)<40) d+=' Q '+((a+x)/2)+' '+(y-14)+' '+x+' '+y;
    else {
      const side=a<rect.width/2?6:rect.width-6;
      d+=' C '+side+' '+b+' '+side+' '+y+' '+x+' '+y;
    }
  });
  const stroke=document.createElementNS(svgNS,'path');
  stroke.setAttribute('d',d);
  svg.replaceChildren(stroke,stroke.cloneNode());
}
function paintMap(map,resize) {
  resize.disconnect();
  for (const trail of map.querySelectorAll('.world-trail')) {
    if(!trail.querySelector('.voyage-leg')){
      const buttons=[...trail.querySelectorAll('.game-level')];
      const first=buttons.find(b=>b.dataset.rewardState==='available');
      if(first) first.dataset.departure='';
      // Keep the original buttons, DOM order and keyboard navigation intact.
      buttons.forEach((button,i)=>{
        const section=Math.floor(i/5),slot=i%5;
        button.style.setProperty('--row',section+1);
        button.style.setProperty('--slot',section%2 ? 5-slot : slot+1);
        button.style.setProperty('--smallrow',section*2+1+(slot>2?1:0));
        button.style.setProperty('--smallslot',slot<3?slot+1:6-slot);
        if(slot!==0)return;
        const scenery=document.createElement('div');
        scenery.setAttribute('aria-hidden','true');
        scenery.className='voyage-leg';
        scenery.dataset.view=chapters[section%chapters.length];
        scenery.style.setProperty('--row',section+1);
        scenery.style.setProperty('--smallrow',section*2+1);
        scenery.style.setProperty('--span',i+3<buttons.length ? 2:1);
        trail.append(scenery);
      });
    }
    resize.observe(trail);
  }
}
export function mountVoyage(pilot){
  const shell=document.querySelector('.game-shell[data-premium-game]');
  if(!shell || shell.hasAttribute('data-voyage'))return;
  const id=shell.dataset.premiumGame;
  const map=shell.querySelector('[data-level-map]');
  const list=map.querySelector('[data-level-list]');
  const board=shell.querySelector('.game-board:not(.game-result):not(.game-levels)');
  const caption=board.querySelector('.game-progress');
  const result=shell.querySelector('[data-level-result]');
  if(!list || !caption || !result)return;
  const index=new Map();
  for(const path of pathsForGame(id))path.numbers.forEach((n,i)=>index.set(n,Math.floor(i/5)));
  const style=document.createElement('link');
  style.rel='stylesheet';
  style.href='/assets/voyage.css';
  const resize=new ResizeObserver(entries=>entries.forEach(entry=>connect(entry.target)));
  const paint=()=>paintMap(map,resize);
  const change=()=>{
    const number=Number(caption.textContent.match(/[0-9]+/)?.[0]);
    const chapter=index.get(number)??0;
    shell.dataset.view=chapters[chapter%chapters.length];
    result.dataset.finale=['arc','sun','orbit'][(number||1)%3];
  };
  const title=shell.querySelector('h1')?.textContent.trim();
  if(title)map.querySelector('h2').dataset.world=title;
  shell.style.setProperty('--scene','url("/assets/worlds/'+id+'.webp")');
  shell.style.setProperty('--pilot','url("/assets/'+pilot+'.webp")');
  const sticker={mishal:'mascot-mishal',robot:'robot',lumaa:'mascot-lumaa',hero:'hero-small'}[pilot];
  shell.style.setProperty('--sticker','url("/assets/'+sticker+'.webp")');
  // Watch only geometry. Backgrounds must never resize the playable board.
  const floor=new ResizeObserver(()=>{
    if(board.hidden || !board.offsetHeight){shell.style.removeProperty('--floor');return}
    const px=shell.getBoundingClientRect().bottom-board.getBoundingClientRect().bottom;
    shell.style.setProperty('--floor',(px>=110 ? Math.floor(px-8) : 0)+'px');
  });
  floor.observe(board);
  floor.observe(shell);
  const ready=()=>{shell.dataset.voyage=id;change();paint()};
  style.addEventListener('load',ready,{once:true});
  document.head.append(style);
  new MutationObserver(change).observe(caption,{subtree:true,characterData:true,childList:true});
  new MutationObserver(paint).observe(list,{childList:true});
}
