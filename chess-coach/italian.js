export const branches=[
 {
  "id": "it-main",
  "title": "Piano main line",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 O-O O-O Re1 Be6 Ne4",
  "goal": "Castle before chasing tactics on the open file.",
  "question": "What does Ne4 free up?",
  "right": "The d2 square for the c1 bishop.",
  "wrong": "The f1 square for castling.",
  "why": "The knight leaves d2 and eyes c5 and g5. Develop the c1 bishop and watch the pressure down the e-file.",
  "focus": 14
 },
 {
  "id": "it-quiet",
  "title": "The slow build",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 O-O Re1 a6 Bb3 Ba7 Nbd2 h6 Nf1 Re8 Ng3",
  "goal": "The c3 pawn supports d4 but takes the knight’s natural square. Use d2 instead.",
  "question": "Where is the knight going from f1?",
  "right": "g3, to support kingside play.",
  "wrong": "b5, to fork the rooks.",
  "why": "The route b1–d2–f1–g3 takes time. Check for …d5 before pushing your kingside pawns.",
  "focus": 6
 },
 {
  "id": "it-center",
  "title": "When the bishop retreats",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb6 Nc3 d6 O-O O-O h3",
  "goal": "The bishop left c5. Keep both center pawns supported.",
  "question": "Why play h3 here?",
  "right": "To deny …Bg4.",
  "wrong": "To attack the b6 bishop.",
  "why": "The knight on f3 helps hold d4. Keep it free of a pin and check whether e5 can gain space.",
  "focus": 8
 },
 {
  "id": "it-solid",
  "title": "The early …d6",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb6 Nc3 Nf6 O-O",
  "goal": "Black has spent a move on …d6. Open the center before the king castles.",
  "question": "After castling, which file could a rook reinforce?",
  "right": "The e-file behind e4.",
  "wrong": "The h-file with check.",
  "why": "A rook on e1 can back up e4. Watch the b6 bishop’s pressure on d4 before advancing a pawn.",
  "focus": 6
 },
 {
  "id": "it-castle",
  "title": "Black castles first",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 O-O O-O d6 Bb3 a6 Nbd2 Ba7 Re1",
  "goal": "Both kings can get safe. There is no need to force an exchange.",
  "question": "What does Re1 add?",
  "right": "Another defender of e4.",
  "wrong": "A direct attack on a7.",
  "why": "Prepare d4. If Black opens the center first, count the defenders of e4 before recapturing.",
  "focus": 8
 },
 {
  "id": "it-pressure",
  "title": "The pin on f3",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 Bg4 h3 Bh5 Re1 O-O Nbd2",
  "goal": "The bishop pins your knight to the queen. Ask it to move before committing the center.",
  "question": "Why bring the other knight to d2?",
  "right": "To reinforce f3 and e4.",
  "wrong": "To attack the h5 bishop.",
  "why": "The new knight supports f3. Consider routing it through f1 once the center is secure.",
  "focus": 12
 },
 {
  "id": "it-knights",
  "title": "The fork on f7",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5",
  "goal": "Black attacked the c4 bishop instead of taking back on d5. Check before retreating.",
  "question": "What does Ne5 attack?",
  "right": "The pawn on c6.",
  "wrong": "The rook on h8.",
  "why": "Black traded a pawn for activity. Watch for …Bd6 gaining time on your knight and get castled soon.",
  "focus": 10
 },
 {
  "id": "it-liver",
  "title": "Fried Liver Attack",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 O-O",
  "goal": "The knight on d5 blocks the bishop’s view of f7. Sacrifice only after checking the king chase.",
  "question": "Why castle with the king exposed on e6?",
  "right": "To secure your own king and activate a rook.",
  "wrong": "To defend c2 directly.",
  "why": "Black threatens a fork on c2. After …Nxc2, calculate checks such as Bxd5+ before worrying about the rook.",
  "focus": 10
 },
 {
  "id": "it-lolli",
  "title": "Lolli Attack",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 d4 exd4 O-O Be7 Nxf7",
  "goal": "Offer a central pawn to open lines before deciding on the knight sacrifice.",
  "question": "What does Nxf7 attack?",
  "right": "The queen and h8 rook.",
  "wrong": "Both bishops.",
  "why": "The fork draws attention to f7. If the king takes, look at Qf3+ along the opened f-file and count the king’s exits.",
  "focus": 10
 },
 {
  "id": "it-trax",
  "title": "Traxler counterattack",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Bxf7+ Ke7 Bb3 Rf8 d3 d6 Nc3",
  "goal": "Black ignores f7 and points a bishop at f2. Take with check to deny the immediate counterattack.",
  "question": "What is the priority after winning the pawn?",
  "right": "Develop while watching …Bxf2+.",
  "wrong": "Send the queen out to grab b7.",
  "why": "The king on e7 cannot castle. Keep an eye on the f-file and finish development before starting another attack.",
  "focus": 8
 },
 {
  "id": "it-ulv",
  "title": "Ulvestad sideline",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 b5 Bf1 Nd4 c3 Nxd5 Ne4",
  "goal": "The b-pawn hits your bishop. Retreat along the diagonal and keep the g2 pawn defended.",
  "question": "Which weak square does Ne4 target?",
  "right": "d6.",
  "wrong": "a7.",
  "why": "Look for a knight check from d6. The d4 knight is active, so check threats to c2 before you castle.",
  "focus": 10
 },
 {
  "id": "it-max",
  "title": "Max Lange Attack",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5",
  "goal": "Drive the f6 knight away. If Black counters with …d5, calculate captures in both directions.",
  "question": "What is the knight on g5 attacking?",
  "right": "The bishop on e6.",
  "wrong": "The queen on d8.",
  "why": "The e6 bishop is pinned to the king by the rook. Compare taking on e6 with supporting the advanced f6 pawn.",
  "focus": 10
 },
 {
  "id": "it-scotch",
  "title": "Scotch Gambit crossover",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 e5 d5 Bb5 Ne4 Nxd4 Bd7 Bxc6 bxc6 O-O",
  "goal": "Push the knight away and develop with a pin. Do not overlook Black’s reply in the center.",
  "question": "Why castle now?",
  "right": "Bring a rook toward the open central files.",
  "wrong": "Win a piece immediately.",
  "why": "Black has doubled c-pawns but active pieces. Challenge the e4 knight and look for pressure on the e-file.",
  "focus": 8
 },
 {
  "id": "it-evans",
  "title": "Evans Gambit",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d6 cxd4 Bb6 Nc3",
  "goal": "Offer b4 to deflect the bishop, then gain time with c3.",
  "question": "Why bring the knight to c3?",
  "right": "Support e4 and contest d5.",
  "wrong": "Block the c1 bishop.",
  "why": "Your compensation is time. Develop the last bishop and consider e5 before Black catches up.",
  "focus": 6
 },
 {
  "id": "it-evans2",
  "title": "The bishop steps back",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Bc5 d4 exd4 O-O d6 cxd4 Bb6 Nc3",
  "goal": "The bishop came back to c5. Push d4 with tempo.",
  "question": "What did the pawn offer buy?",
  "right": "Two central pawns and active pieces.",
  "wrong": "An extra rook.",
  "why": "Use your lead in development. Check the b6 bishop’s pressure on d4 and watch for …Nf6.",
  "focus": 8
 },
 {
  "id": "it-decline",
  "title": "Evans declined",
  "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6 a4 a6 Nc3 Nf6 Nd5 Nxd5 exd5",
  "goal": "Black kept the bishop. Gain space but check the e4 pawn before advancing again.",
  "question": "What does exd5 open?",
  "right": "The e-file for a rook.",
  "wrong": "The h-file for the queen.",
  "why": "Your pawn on d5 attacks the c6 knight. Castle and put a rook on e1 while the black king is central.",
  "focus": 6
 },
 {
  "id": "it-hungary",
  "title": "Hungarian Defense",
  "path": "e4 e5 Nf3 Nc6 Bc4 Be7 d4 d6 Nc3 Nf6 O-O O-O Re1 Bg4 d5",
  "goal": "Black’s quiet bishop move gives you time to build a center.",
  "question": "What does d5 force Black to consider?",
  "right": "Where the c6 knight should go.",
  "wrong": "How to defend a check.",
  "why": "The pawn gains space with tempo. Prepare queenside play and watch for …f5 against your center.",
  "focus": 6
 },
 {
  "id": "it-paris",
  "title": "Paris Defense",
  "path": "e4 e5 Nf3 Nc6 Bc4 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 O-O O-O Re1",
  "goal": "The d6 pawn shuts in the f8 bishop. Open the center while White has more activity.",
  "question": "What does Re1 protect?",
  "right": "The e4 pawn.",
  "wrong": "The c4 bishop.",
  "why": "Look for a moment to play Bf4 or Bg5. Keep e4 covered if the c3 knight leaves.",
  "focus": 6
 },
 {
  "id": "it-blackburne",
  "title": "Blackburne Shilling trap",
  "path": "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 O-O d6 d3 Nf6 c3 dxc3 Qb3 Qd7 Nxc3",
  "goal": "The e5 pawn is bait. Trading knights removes the threat to c2 before you take anything else.",
  "question": "What is the benefit of recapturing on c3?",
  "right": "You gain a developed knight.",
  "wrong": "You force immediate mate.",
  "why": "Your queen and bishop point at f7. Check Black’s defenses first. A target is not always a winning capture.",
  "focus": 6
 },
 {
  "id": "it-rousseau",
  "title": "Rousseau Gambit",
  "path": "e4 e5 Nf3 Nc6 Bc4 f5 d4 fxe4 Nxe5 Nf6 Nf7 Qe7 Nxh8 d5 Bxd5 Bg4 Bxc6+ bxc6 Qd2",
  "goal": "The f-pawn left f7. Jump in with tempo against both the queen and rook.",
  "question": "What does Qd2 answer?",
  "right": "The bishop’s attack on the queen.",
  "wrong": "A check from the king.",
  "why": "The bishop on g4 attacks d1. Save the queen and look for a route home for the h8 knight.",
  "focus": 8
 },
 {
  "id": "it-early",
  "title": "Early queen sortie",
  "path": "e4 e5 Nf3 Nc6 Bc4 Qf6 Nc3 Bc5 Nd5 Qd8 d4 exd4 O-O d6 b4",
  "goal": "Black’s queen is a target. Develop the b1 knight and hit the queen from d5.",
  "question": "Which piece does b4 attack?",
  "right": "The bishop on c5.",
  "wrong": "The rook on a8.",
  "why": "Drive the bishop away before taking on d4. Compare the two sides’ development and use the open center.",
  "focus": 6
 }
];

export const units=[
 ['First principles','0','1-full','main'],
 ['The quiet Italian','2-full','quiet','pressure','castle'],
 ['Central breaks','center','solid','scotch','max'],
 ['Two Knights','knights','ulv','liver','lolli'],
 ['Counterattacks','trax','blackburne','rousseau'],
 ['Evans Gambit','evans','evans2','decline'],
 ['Other defenses','hungary','paris','early']
];
export function orderItalian(old){
 const all=[...old,...branches];
 return units.flatMap(([group,...keys])=>keys.map(k=>{
  const l=all.find(x=>x.id===(/^\d/.test(k)?'italian-':'it-')+k);
  return {...l,group};
 }));
}
const cache=new Map();
export async function sampleGames(games,read,ratings={}){
 const rows=[];
 for(const g of games.filter(g=>g.color==='w').sort((a,b)=>new Date(b.played_at)-new Date(a.played_at)).slice(0,150)){
  try{
   if(!cache.has(g.id)){
    const {pgn}=await read(g.id);
    const tags=key=>Number(pgn.match(new RegExp('\\['+key+' "(\\d+)"'))?.[1]);
    let body=pgn.replace(/\[[^\]]*\]/g,' ').replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ');
    while(/\([^()]*\)/.test(body))body=body.replace(/\([^()]*\)/g,' ');
    const moves=body.replace(/\d+\.+|\$\d+|[!?]/g,' ').replace(/0-0/g,'O-O').trim().split(/\s+/).slice(0,36);
    cache.set(g.id,{moves,opp:tags('BlackElo'),me:tags('WhiteElo')});
   }
   const {moves,opp,me}=cache.get(g.id);
   if(moves.slice(0,5).join(' ')!=='e4 e5 Nf3 Nc6 Bc4'||moves.length<6)continue;
   const near=Math.abs(opp-(ratings?.[g.time_class]||me))<=200;
   rows.push({moves,near});
  }catch{ /* A missing PGN should not block the course. */ }
 }
 return rows;
}
const follows=(line,prefix)=>prefix.every((m,i)=>line.moves[i]===m);
export function frequency(lines,rows){
 const stats=new Map();
 for(const row of rows){
  let n=5,candidates=lines;
  while(n<row.moves.length){
   const next=candidates.filter(l=>l.moves[n]===row.moves[n]);
   if(!next.length)break;
   n++;candidates=next;
  }
  if(n<6)continue;
  for(const l of candidates){
   const old=stats.get(l.id)||{count:0,score:0};
   stats.set(l.id,{count:old.count+1,score:old.score+(row.near?2:1)});
  }
 }
 return stats;
}
export function choices(lines,prefix){
 return [...new Set(lines.filter(l=>follows(l,prefix)).map(l=>l.moves[prefix.length]).filter(Boolean))];
}
export function blackReply(lines,prefix,rows,errors,random=Math.random){
 const moves=choices(lines,prefix);
 const weights=moves.map(san=>{
  const next=[...prefix,san];
  const seen=rows.filter(r=>follows(r,next)).reduce((n,r)=>n+(r.near?2:1),0);
  return 1+Math.min(6,seen)+Math.min(4,errors[next.join(' ')]||0);
 });
 let pick=random()*weights.reduce((a,b)=>a+b,0);
 return moves.find((_,i)=>(pick-=weights[i])<0)||moves.at(-1);
}
export function examCards(lines,random=Math.random){
 // Distinct decision positions. Include earlier decisions as well as endpoints.
 const cards=new Map();
 for(const l of lines)for(let i=6;i<l.moves.length;i+=2){
  const key=l.moves.slice(0,i).join(' ');
  if(!cards.has(key))cards.set(key,{line:l,i});
 }
 const a=[...cards.values()];
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];
 }
 const picked=[],groups=new Set();
 for(const card of a)if(!groups.has(card.line.group)){
  picked.push(card);groups.add(card.line.group);
 }
 return [...picked,...a.filter(t=>!picked.includes(t))].slice(0,5);
}
