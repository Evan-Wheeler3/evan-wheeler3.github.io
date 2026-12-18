// Original teaching paths. Each checkpoint is the position before a player's decision.
export const courses=[
 {id:'italian',name:'Italian Game',side:'w',goal:'Develop with threats, then build a center.',chapters:[
 ['Aim at f7','e4 e5 Nf3 Nc6 Bc4','Develop the bishop where it puts pressure on the king’s weakest pawn.', 'Why choose the c4 diagonal?', 'It targets f7, guarded only by the king.', 'It pins the knight on c6.', 'Trace c4–d5–e6–f7. The knight is on a different diagonal.'],
 ['When the bishop mirrors you','e4 e5 Nf3 Nc6 Bc4 Bc5 c3','Prepare d4 with a pawn so you can recapture in the center.', 'What does c3 prepare?', 'A supported d4 push.', 'An immediate attack on the bishop on c5.', 'The pawn on c3 controls d4. It also takes away the usual c3 square from your knight.'],
 ['When the knight attacks','e4 e5 Nf3 Nc6 Bc4 Nf6 d3','Notice the attack on e4 before carrying on with your plan.', 'What changed after …Nf6?', 'The e4 pawn needs attention.', 'The bishop on c4 is pinned.', 'The knight attacks e4. Playing d3 protects it and opens the c1 bishop’s diagonal.']
 ]},
 {id:'caro',name:'Caro-Kann Defense',side:'b',goal:'Challenge the center and free the light bishop.',chapters:[
 ['Two pawns working together','e4 c6 d4 d5','Use the c-pawn to support the break against e4.', 'Why start with …c6?', 'It backs up …d5.', 'It attacks e4 immediately.', 'From c6 the pawn controls d5. Your next pawn move attacks e4.'],
 ['Against the Advance','e4 c6 d4 d5 e5 Bf5','Get the bishop out before the pawn chain closes.', 'What would …e6 restrict?', 'The bishop on c8.', 'The knight on b8.', 'Follow c8–d7–e6–f5. Play …Bf5 while the path is clear.'],
 ['Against the Exchange','e4 c6 d4 d5 exd5 cxd5','Replace the captured d-pawn without exposing the queen.', 'Why take back with a pawn?', 'It restores a central pawn.', 'It checks the white king.', 'The c-pawn moves to d5, freeing c6 for your knight. Your queen stays safe on d8.']
 ]},
 {id:'spanish',name:'Ruy Lopez',side:'w',goal:'Pressure e5 without rushing the exchange.',chapters:[
 ['Attack the defender','e4 e5 Nf3 Nc6 Bb5','Look past the knight to the pawn it protects.', 'What is the bishop pressuring?', 'The knight defending e5.', 'The pawn on f7 directly.', 'The knight on c6 protects e5. It is not pinned to the king because d7 is still occupied.'],
 ['When the pawn attacks','e4 e5 Nf3 Nc6 Bb5 a6 Ba4','Keep the bishop and its pressure on c6.', 'What does Ba4 preserve?', 'The diagonal to c6.', 'Control of the a6 pawn.', 'The bishop looks through b5 to c6. Watch for …b5 chasing it again.'],
 ['Against the Berlin','e4 e5 Nf3 Nc6 Bb5 Nf6 O-O','When e4 comes under attack, compare activity with pawn defense.', 'What does castling accomplish here?', 'It gets the king safe and prepares rook activity.', 'It directly defends e4.', 'The rook on f1 can move to e1. If …Nxe4, look for d4 to open the center.']
 ]},
 {id:'sicilian',name:'Sicilian Defense',side:'b',goal:'Trade a flank pawn for a central pawn.',chapters:[
 ['Challenge d4','e4 c5 Nf3 d6','Contest d4 from the side, then cover e5 before developing the knight.', 'What does …d6 add?', 'Control of e5.', 'An attack on f3.', 'The pawn on d6 guards e5 and clears d7 for the c8 bishop.'],
 ['Open the c-file','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6','After trading on d4, develop with an attack.', 'What does …Nf6 threaten?', 'The pawn on e4.', 'The knight on d4.', 'The knight on f6 attacks e4. White often develops the b1 knight to c3 to protect it.'],
 ['The Najdorf idea','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','Deny a useful landing square before choosing your central structure.', 'Which entry square does …a6 cover?', 'b5.', 'd5.', 'A pawn on a6 controls b5 and can support …b5. Now compare …e5 with …e6.']
 ]}
];
for(const course of courses)course.chapters=course.chapters.map(([title,path,goal,question,right,wrong,why],i)=>({
 title,path,goal,question,right,wrong,why,moves:path.split(' '),name:'Course · '+title,id:course.id+'-'+i
}));
export function schedule(previous,clean,now=Date.now()){
 const level=clean?Math.min((previous?.level||0)+1,4):0;
 return {level,clean,at:now,due:now+[10/1440,1,3,7,14][level]*86400000};
}
