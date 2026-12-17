import { Chess, SQUARES } from './lib/chess.js';
import { passTurn } from './analyze.js';

const value = {p:1,n:3,b:3,r:5,q:9,k:100};
const name = {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const file = s => s.charCodeAt(0);
const rank = s => Number(s[1]);
const contents = board => board.board().flat().filter(Boolean);
const adjacent = (a,b) => Math.max(Math.abs(file(a)-file(b)),Math.abs(rank(a)-rank(b)))<=1;
const attacks = (c,s,t) => c.attackers(t,c.get(s).color).includes(s);
const pieceName = p => name[p.type]+' on '+p.square;
const center = ['d4','e4','d5','e5'];
const distance = sq => Math.max(Math.abs(file(sq)-100.5),Math.abs(rank(sq)-4.5));

// A hypothetical pass is only used to test a one-move threat, never as a legal continuation.
function mateThreats(c) {
  const fen=passTurn(c.fen());
  if (!fen) return [];
  return new Chess(fen).moves().filter(s=>s.endsWith('#'));
}

function rays(c, us) {
  const pairs=[];
  for (const front of contents(c).filter(p=>p.color!==us)) {
    for (const from of c.attackers(front.square,us)) {
      if (!'brq'.includes(c.get(from).type)) continue;
      const dx=Math.sign(file(front.square)-file(from)), dy=Math.sign(rank(front.square)-rank(from));
      let x=file(front.square)+dx, y=rank(front.square)+dy;
      while (x>=97 && x<=104 && y>=1 && y<=8) {
        const square=String.fromCharCode(x)+y;
        const rear=c.get(square);
        if (rear) {
          if (rear.color!==us && value[rear.type]!==value[front.type])
            pairs.push({from,front,rear:{...rear,square},key:from+front.square+square});
          break;
        }
        x+=dx; y+=dy;
      }
    }
  }
  return pairs;
}

function burdens(c, color) {
  const map=new Map();
  for (const p of contents(c)) {
    if (p.color!==color || p.type==='k' || !c.isAttacked(p.square,color==='w'?'b':'w')) continue;
    const guards=c.attackers(p.square,color);
    if (guards.length!==1) continue;
    const targets=map.get(guards[0]) || [];
    targets.push(p.square);
    map.set(guards[0],targets);
  }
  return map;
}

// Each observation is tied to a board difference or to the exact engine variation.
// Priority determines reading order, not a numerical contribution to evaluation.
export function lessons(fen, san, line=[san], top=false) {
  const before=new Chess(fen), after=new Chess(fen);
  const m=after.move(san);
  if (after.isGameOver()) return [];
  const us=m.color, them=after.turn(), step=us==='w'?1:-1;
  const pieces=contents(after), old=contents(before);
  const me=pieces.find(p=>p.square===m.to);
  const pawns=pieces.filter(p=>p.type==='p');
  const enemy=pawns.filter(p=>p.color===them), own=pawns.filter(p=>p.color===us);
  const king=pieces.find(p=>p.color===us && p.type==='k').square;
  const notes=[];
  function add(priority,title,text,...squares) {
    if (!notes.some(n=>n.title===title)) notes.push({priority,title,text,squares:[...new Set(squares)]});
  }

  // A supposed pin can backfire if the front piece moves with a threat.
  let reply;
  if (line[0]===san && line[1]) {
    const response=new Chess(after.fen());
    reply=response.move(line[1]);
    const danger=mateThreats(response)[0];
    for (const target of contents(response).filter(p=>p.color===us && 'rq'.includes(p.type))) {
      const source=response.attackers(target.square,them).find(s=>s!==reply.to &&
        !after.attackers(target.square,them).includes(s) && 'rbq'.includes(response.get(s).type));
      if (!source) continue;
      const attacker=name[response.get(source).type];
      add(104,'Discovered attack',`After ${reply.san}, the ${name[reply.piece]} leaves ${reply.from}, opening the ${attacker}’s path from ${source} to the ${pieceName(target)}.`+
        (danger?` The same move threatens ${danger}. Can you meet both threats?`:' Check whether the moving piece creates a second threat.'),
        source,reply.from,target.square,reply.to);
    }
  }
  const threats=mateThreats(before);
  if (threats.length && !after.moves().some(s=>s.endsWith('#')))
    add(100,'Preventing mate',`If given another turn before ${san}, the opponent could play ${threats[0]}. After ${san} there is no immediate mate for them.`,king,m.to);
  const mate=mateThreats(after)[0];
  if (mate) add(99,'Mate threat',`${san} threatens ${mate}. Look for a check, a capture of the attacker or a way to cover the mating square.`,m.to,mate.match(/[a-h][1-8](?=[^0-9]*$)/)?.[0] || m.to);

  const targets=pieces.filter(p=>p.color===them && p.type!=='p' && attacks(after,m.to,p.square))
    .sort((a,b)=>value[b.type]-value[a.type]);
  if (targets.length>1) {
    const [a,b]=targets;
    add(95,'Fork',`The ${pieceName(me)} attacks the ${pieceName(a)} and the ${pieceName(b)}. Can one reply protect both?`,m.to,a.square,b.square);
  }
  const previous=new Set(rays(before,us).map(pair=>pair.key));
  for (const {from,front,rear,key} of rays(after,us)) {
    if (previous.has(key)) continue;
    const pin=value[front.type]<value[rear.type];
    if (pin && reply?.from===front.square) continue;
    add(92,pin?(rear.type==='k'?'Absolute pin':'Relative pin'):'Skewer',
      `The ${name[after.get(from).type]} on ${from} lines up the ${pieceName(front)} with the ${pieceName(rear)} behind it. `+
      (rear.type==='k'?'Moving off that line would expose the king.':'Check what happens if the front piece moves away.'),from,front.square,rear.square);
  }
  for (const color of [them,us]) {
    const was=burdens(before,color);
    for (const [guard,squares] of burdens(after,color)) {
      if (squares.length<2 || squares.every(s=>was.get(guard)?.includes(s))) continue;
      add(82,'Possible overload',`The ${name[after.get(guard).type]} on ${guard} is the only defender of both ${squares[0]} and ${squares[1]}. If it recaptures on one, can it still protect the other?`,guard,...squares.slice(0,2));
    }
  }

  if (m.isKingsideCastle() || m.isQueensideCastle())
    add(85,'Castling',`The king reaches ${king} and the rook comes to ${m.isKingsideCastle()?'f':'d'}${king[1]}. Check whether the pawns in front of the king can stay in place.`,king,(m.isKingsideCastle()?'f':'d')+king[1]);
  for (const p of own.filter(p=>adjacent(king,p.square))) {
    const defender=after.attackers(p.square,us).find(s=>s!==king && !before.attackers(p.square,us).includes(s));
    if (defender && p.square!==m.to && (before.isAttacked(p.square,them) || defender!==m.to))
      add(86,'King safety',`The ${name[after.get(defender).type]} on ${defender} now guards ${p.square} beside the king. Check whether an attack there still works.`,king,p.square,defender);
  }
  if (m.piece==='p' && adjacent(m.from,king) && !adjacent(m.to,king))
    add(54,'Pawn shield',`The pawn leaves ${m.from} beside the king. That may give the king room, but check which enemy pieces can use the opening.`,king,m.from,m.to);

  const ahead=(s,t)=>step*(rank(t)-rank(s))>0;
  const passed=(s,list)=>!list.some(p=>Math.abs(file(p.square)-file(s))<=1 && ahead(s,p.square));
  if (me.type==='p') {
    if (passed(m.to,enemy)) {
      const goal=m.to[0]+(us==='w'?'8':'1');
      add(83,'Passed pawn',`There is no opposing pawn ahead on this or a neighboring file to challenge the pawn on ${m.to}. Trace the route to ${goal} and look for a blockade.`,m.to,goal);
    }
    const doubled=own.find(p=>p.square!==m.to && file(p.square)===file(m.to));
    if (doubled && file(m.from)!==file(m.to))
      add(74,'Doubled pawns',`The pawns on ${doubled.square} and ${m.to} share a file and cannot defend each other. Look for a useful open file in return.`,m.to,doubled.square);
    const isolated=own.find(p=>!own.some(q=>Math.abs(file(p.square)-file(q.square))===1) &&
      old.some(q=>q.color===us && q.type==='p' && Math.abs(file(p.square===m.to?m.from:p.square)-file(q.square))===1));
    if (isolated) add(72,'Isolated pawn',`The ${isolated.square} pawn has no friendly pawn on a neighboring file. A piece may have to defend it.`,isolated.square);
  }

  if ('nb'.includes(me.type) && step*(rank(m.to)-4.5)>0 &&
    after.attackers(m.to,us).some(s=>after.get(s).type==='p') &&
    !enemy.some(p=>Math.abs(file(p.square)-file(m.to))===1 && ahead(m.to,p.square)))
    add(84,'Outpost',`A friendly pawn supports the ${pieceName(me)}. No opposing pawn on a neighboring file can advance to attack it. Look for targets from this square.`,m.to,...after.attackers(m.to,us).filter(s=>after.get(s).type==='p'));
  for (const rook of pieces.filter(p=>p.type==='r' && p.color===us)) {
    const f=rook.square[0];

    const open=!enemy.some(p=>p.square[0]===f);
    const entered=rook.square===m.to && m.from[0]!==f;
    const cleared=old.some(p=>p.type==='p' && p.square[0]===f && (open || p.color===us));
    if ((entered || cleared) && !own.some(p=>p.square[0]===f)) add(76,open?'Open file':'Half-open file',
      `The rook on ${rook.square} has ${open?'no pawns':'no friendly pawn'} on the ${f}-file. Check how far it can penetrate before the opponent contests it.`,rook.square,f+'1',f+'8');
    const passer=own.find(p=>p.square[0]===f && ahead(rook.square,p.square) && passed(p.square,enemy) && attacks(after,rook.square,p.square));
    if (passer && [rook.square,passer.square].includes(m.to))
      add(81,'Rook behind a passer',`The rook on ${rook.square} supports the passed pawn on ${passer.square} from behind. It can keep defending the pawn as it advances along the file.`,rook.square,passer.square);
  }
  if (me.type==='k' && !pieces.some(p=>p.type==='q') && distance(m.to)<distance(m.from))
    add(75,'Active king',`With queens off the board, the king steps closer to the center on ${m.to}. Compare its route to the nearest pawns with the opposing king’s route.`,m.from,m.to);
  if (me.type==='q' && m.captured==='q' && reply) {
    const exchange=new Chess(after.fen());
    const reply=exchange.move(line[1]);
    if (reply.captured==='q' && !contents(exchange).some(p=>p.type==='q')) {
      const margin=contents(exchange).reduce((n,p)=>n+(p.color===us?1:-1)*value[p.type],0);
      add(85,'Queen trade',`After ${reply.san} both queens are gone. `+(margin>0?
        'The moving side keeps a material lead with fewer queen checks to defend. Check whether the remaining pawns can advance safely.':
        'Compare the kings and passed pawns in the resulting ending before accepting the trade.'),m.to,king);
    }
  }
  if (m.captured==='q' && !pieces.some(p=>p.type==='q'))
    add(78,'Queens off',`The last queen leaves the board. Recheck king activity and pawn races before trading more pieces.`,m.to,king);
  const reach=(c,s)=>SQUARES.filter(t=>attacks(c,s,t) && c.get(t)?.color!==us);
  const prior=reach(before,m.from), now=reach(after,m.to);
  const gained=now.filter(t=>!prior.includes(t) && center.includes(t));
  if (gained.length) add(55,'Central control',`From ${m.to} the ${name[me.type]} adds pressure on ${gained.join(' and ')}. Check which opposing pieces want those squares.`,m.to,...gained);
  if ('nbrq'.includes(me.type) && now.length>=prior.length+2)
    add(51,'Piece activity',`The ${name[me.type]} attacks ${now.length} squares without friendly pieces from ${m.to}, up from ${prior.length} on ${m.from}. Check which of those squares are safe.`,m.from,m.to);
  if ('bn'.includes(me.type) && m.from[1]===(us==='w'?'1':'8') && m.to[1]!==m.from[1])
    add(56,'Development',`The ${name[me.type]} comes off the back rank to ${m.to}. Look for a way to bring the remaining pieces into play.`,m.from,m.to);

  // A move can quietly rule out a specific reply by changing the available legal moves.
  const hypothetical=passTurn(fen);
  if (hypothetical && !after.inCheck()) {
    const legal=after.moves({verbose:true});
    for (const threat of new Chess(hypothetical).moves({verbose:true})) {
      if (!threat.captured || value[threat.captured]<=value[threat.piece]) continue;
      if (m.to===threat.from || m.from===threat.to || legal.some(r=>r.from===threat.from && r.to===threat.to)) continue;
      add(84,'Preventing a capture',`Before ${san}, an opponent given the move could play ${threat.san}. That capture from ${threat.from} to ${threat.to} is no longer legal. Look at what changed along the line.`,threat.from,threat.to,m.to);
    }
  }
  if (!notes.length && !m.captured && !after.inCheck()) {
    const changed=now.filter(t=>!prior.includes(t)).slice(0,3);
    if (changed.length) add(20,'New targets',`From ${m.to}, the ${name[me.type]} now covers ${changed.join(', ')}. Look at whether these squares matter in the reply below.`,m.to,...changed);
  }

  // Only describe material actually given up in the calculated line.
  if (top && line[0]===san && line.length>=3) {
    const variation=new Chess(fen);
    let delta=0;
    const moves=line.slice(0,6).map(s=>{
      const move=variation.move(s);
      delta+=(move.color===us?1:-1)*((value[move.captured]||0)+(move.promotion?value[move.promotion]-1:0));
      return move;
    });
    if (delta<0 && moves[1].captured && moves[1].to===m.to) {
      add(80,'Possible sacrifice',`After ${moves[1].san}, this line gives up ${-delta} material point${delta===-1?'':'s'} by the time the line reaches ${moves.at(-1).san}. Stockfish still ranks ${san} first here. Follow ${moves[2].san} to see what the moving side gets in return.`,m.to);
    }
  }
  return notes.sort((a,b)=>b.priority-a.priority);
}
