// The local index contains positions, ECO names, legal outgoing moves and named PGN paths.
let positions={},names={},edges={},paths={};
try{
 const {data}=await import('./openings.js?v=20');
 const compressed=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
 [positions,names,edges,paths]=await new Response(stream).json();
}catch{ /* Keep replay and engine analysis usable if the optional book cannot load. */ }
function position(fen){return positions[fen.split(' ').slice(0,4).join(' ')]}
export function bookMove(move){
 if(!move?.before)return null;
 const from=position(move.before),to=position(move.after);
 if(to===undefined||edges[from]?.[move.san]!==to)return null;
 return {name:names[to]||names[from]||'',choices:Object.keys(edges[to]||{})};
}
export function openingTrail(moves){
 let name='';
 return moves.map(move=>{
  const hit=bookMove(move);
  if(hit?.name)name=hit.name;
  return {book:!!hit,name};
 });
}
// Fast path for importing many games without replaying every PGN.
export function openingFromPgn(pgn){
 const text=pgn.replace(/\[[^\]]*\]/g,' ').replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ').replace(/\d+\.+|\$\d+|[!?]/g,' ').trim();
 let path='',name='';
 for(const san of text.split(/\s+/).slice(0,60)){
  path+=(path?' ':'')+san;
  if(Object.hasOwn(paths,path))name=paths[path];
 }
 return name;
}

// Keep stable links by using the actual SAN path, even when the data order changes.
export const catalog=Object.entries(paths).map(([path,name])=>({path,name,moves:path.split(' ')}))
 .sort((a,b)=>a.moves.length-b.moves.length||a.name.localeCompare(b.name));
export function trainerLink(name){
 const line=catalog.find(x=>x.name===name);
 return line?'#openings/'+encodeURIComponent(line.path):'';
}
