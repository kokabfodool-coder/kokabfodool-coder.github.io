/* Pure, offline-ready learning recommendations. Never writes or transfers child data. */
export const learningAreas = [
  {id:'letters', ar:'الحروف والقراءة', en:'Letters & reading', categories:['letters'], tone:'violet'},
  {id:'math', ar:'الأرقام والحساب', en:'Numbers & maths', categories:['math'], tone:'mint'},
  {id:'discovery', ar:'الاكتشاف والتفكير', en:'Explore & think', categories:['science','puzzles'], tone:'sun'}
];
const allowedAges = ['3-5','6-7','8-10'];
const validScore = n => Number.isInteger(n) && n >= 1 && n <= 3 ? n : 0;
const orderByPriority = (a,b) =>
  (a.complete === b.complete ? 0 : a.complete ? 1 : -1) ||
  Number(b.resuming) - Number(a.resuming) ||
  ((a.started && !a.complete ? 0 : 1) - (b.started && !b.complete ? 0 : 1)) ||
  (a.resuming ? b.lastPlayed - a.lastPlayed : a.lastPlayed - b.lastPlayed) || (a.ratio - b.ratio) || a.order - b.order;

const pathNumbers = p => p.numbers ?? Array.from({length:p.last-p.first+1},(_,i)=>p.first+i);

/** Items: {id,ar,en,category,paths:[{age,first,last,ar,en}],scores,lastPlayed}. */
export function buildLearningPlan(agePreference, items) {
  const explicitAge = allowedAges.includes(agePreference);
  const age = explicitAge ? agePreference : '3-5'; // A visible starter suggestion, not an inferred age.
  const entries = (Array.isArray(items) ? items : []).flatMap((item, order) => {
    const paths = Array.isArray(item.paths) ? item.paths : [];
    const selected = paths.find(path => path.age === age);
    if (!selected) return [];
    const scores = Array.isArray(item.scores) ? item.scores : [];
    let done = 0, threeStars = 0, stars = 0, firstOpen, reviewLevel;
    for (const n of pathNumbers(selected)) {
      const v = validScore(scores[n - 1]);
      if (v) { done++; stars += v; if (v === 3) threeStars++; }
      else firstOpen ??= n;
      if (v && v < 3 && (!reviewLevel || v < scores[reviewLevel - 1])) reviewLevel = n;
    }
    const checkpoint = item.checkpoints?.[firstOpen - 1];
    const resuming = Number.isInteger(checkpoint?.round) && checkpoint.round >= 0 &&
      Number.isInteger(checkpoint.mistakes) && checkpoint.mistakes >= 0;
    const total = pathNumbers(selected).length;
    const complete = done === total;
    return [{...item, order, path:selected, done, total, stars, threeStars,
      resuming, reviewLevel, started:done > 0, complete, ratio:done / total,
      nextLevel:complete ? (reviewLevel ?? selected.first) : firstOpen,
      lastPlayed:Number.isFinite(item.lastPlayed) ? item.lastPlayed : 0}];
  });
  const missions = [];
  const areas = learningAreas.map(area => {
    const matches = entries.filter(item => area.categories.includes(item.category));
    const sorted = [...matches].sort(orderByPriority);
    const best = sorted[0] || null;
    if (best) missions.push({...best, areaId:area.id, tone:area.tone, areaAr:area.ar, areaEn:area.en});
    return {id:area.id, ar:area.ar, en:area.en, tone:area.tone,
      games:matches.length, done:matches.reduce((sum,item)=>sum+item.done,0),
      total:matches.reduce((sum,item)=>sum+item.total,0),
      stars:matches.reduce((sum,item)=>sum+item.stars,0),
      threeStars:matches.reduce((sum,item)=>sum+item.threeStars,0),
      suggested:best ? {id:best.id, ar:best.ar, en:best.en, nextLevel:best.nextLevel} : null};
  });
  // Parent report: if no age was selected, count every available level, not just the starter stage.
  const report = learningAreas.map(area => {
    const games = (Array.isArray(items) ? items : []).filter(item => area.categories.includes(item.category));
    let done=0, total=0, stars=0, threeStars=0;
    const practiced=[];
    let review;
    for (const item of games) {
      const scores = Array.isArray(item.scores) ? item.scores : [];
      for (const path of Array.isArray(item.paths) ? item.paths : []) {
        if (explicitAge && path.age !== age) continue;
        const before=done;
        for (const n of pathNumbers(path)) {
          const score=validScore(scores[n-1]); total++;
          if(!score) continue;
          done++; stars+=score;
          if(score===3) threeStars++;
          else if(!review || score<review.score){
            review={id:item.id,ar:item.ar,en:item.en,path,nextLevel:n,review:true,score};
          }
        }
        if(done>before) practiced.push(path);
      }
    }
    const best = missions.find(item => item.areaId===area.id);
    const suggested = review ?? (best && {id:best.id, ar:best.ar, en:best.en, path:best.path,
      nextLevel:best.nextLevel, complete:best.complete});
    return {id:area.id, ar:area.ar, en:area.en, tone:area.tone,
      total, done, stars, threeStars, practiced, suggested};
  });
  return {age, explicitAge, missions, areas, report};
}
