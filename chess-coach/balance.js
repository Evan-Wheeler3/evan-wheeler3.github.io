import { getEngine } from './engine.js';

const values = { p:1, n:3, b:3, r:5, q:9, k:0 };
const leader = n => n > 0 ? 'White' : 'Black';
const readings = new Map();

export function material(chess) {
  const totals = {w:0,b:0};
  for (const p of chess.board().flat()) if (p) totals[p.color] += values[p.type];
  const diff = totals.w - totals.b;
  return { ...totals, label: diff ? leader(diff)+' +'+Math.abs(diff) : 'Equal' };
}

// Always normalize the side-to-move engine score to White, independent of orientation.
export function evaluation(chess, row) {
  const sign = chess.turn()==='w' ? 1 : -1;
  if (chess.isCheckmate()) return { label: leader(-sign)+' wins', width: sign===1 ? 0 : 100 };
  if (chess.isDraw()) return { label:'Draw', width:50 };
  if (row?.mate != null) {
    const mate = row.mate*sign;
    return { label:leader(mate)+' M'+Math.abs(mate), width:mate>0?100:0 };
  }
  if (!Number.isFinite(row?.cp)) return null;
  const cp = sign*row.cp;
  return {
    label:cp ? leader(cp)+' +'+(Math.abs(cp)/100).toFixed(2) : 'Equal',
    width:50+48*Math.tanh(cp/450)
  };
}

function reading(chess) {
  const fen=chess.fen();
  if (!readings.has(fen)) {
    const pending=getEngine().search(fen,{nodes:120000}).then(([row])=>{
      const result=evaluation(chess,row);
      if (!result) throw Error('No evaluation');
      return result;
    }).catch(error=>{
      readings.delete(fen);
      throw error;
    });
    if (readings.size>=256) readings.delete(readings.keys().next().value);
    readings.set(fen,pending);
  }
  return readings.get(fen);
}

export function storedReading(win, player) {
  if (!Number.isFinite(win) || win<0 || win>100) return null;
  const white = player==='w' ? win : 100-win;
  const label = white===50 ? 'Even' : leader(white-50)+' '+Math.round(Math.max(white,100-white))+'%';
  return {label:'Saved · '+label,width:white};
}

export function balance(el) {
  const box=document.createElement('div');
  box.className='balance';
  box.innerHTML=`<div class="readings"><span>Eval <strong></strong></span><span>Material <strong></strong></span></div>
    <div class="track" aria-hidden="true"><i></i></div>`;
  el.before(box);
  const [score,count]=box.querySelectorAll('strong');
  const track=box.querySelector('.track');
  const retry=document.createElement('button');
  retry.type='button';
  retry.className='link';
  retry.hidden=true;
  retry.textContent='Retry Stockfish';
  box.append(retry);
  let timer, generation=0, position, saved;
  retry.onclick=()=>{
    retry.hidden=true;
    generation++;
    display(saved);
    schedule();
  };
  function display(value) {
    score.textContent=value?.label || '…';
    track.classList.toggle('waiting',!value);
    track.firstChild.style.width=(value?.width ?? 50)+'%';
  }

  function schedule() {
    clearTimeout(timer);
    const ticket=generation;
    timer=setTimeout(async()=>{
      if (!box.isConnected || !box.getClientRects().length || !position) return;
      try {
        const result=await reading(position);
        if (generation===ticket) {
          retry.hidden=true;
          display(result);
        }
      } catch (error) {
        if (generation!==ticket) return;
        console.warn('Live evaluation failed',error);
        display(saved);
        if (!saved) score.textContent='Engine offline';
        retry.hidden=false;
      }
    },120);
  }

  // The comparison and training boards often start inside a hidden panel.
  // A resize observer tied to the element lets them wake up when revealed.
  if (typeof ResizeObserver!=='undefined') {
    new ResizeObserver(()=>{ if (position && retry.hidden && box.offsetWidth) schedule(); }).observe(box);
  }
  return (chess,win,player)=>{
    retry.hidden=true;
    saved=storedReading(win,player);
    generation++;
    const {w,b,label}=material(chess);
    count.textContent=label;
    count.parentElement.title='White '+w+' · Black '+b+' · Pawn 1, knight or bishop 3, rook 5, queen 9';
    score.parentElement.title='Stockfish estimate in pawns. M means mate in the indicated number of moves.';
    const final=evaluation(chess);
    display(final || saved);
    position=final?null:chess;
    if (position) schedule();
  };
}
