import {orderItalian} from './italian.js?v=26';
// The final position in each branch is the checkpoint. Notes align to the last moves.
export const courses=[
  {
    "id": "italian",
    "name": "Italian Game",
    "side": "w",
    "goal": "Develop with threats, then build a center.",
    "chapters": [
      {
        "title": "Aim at f7",
        "path": "e4 e5 Nf3 Nc6 Bc4",
        "goal": "Develop the bishop where it puts pressure on the king’s weakest pawn.",
        "question": "Why choose the c4 diagonal?",
        "right": "It targets f7, guarded only by the king.",
        "wrong": "It pins the knight on c6.",
        "why": "Trace c4–d5–e6–f7. The knight is on a different diagonal.",
        "id": "italian-0"
      },
      {
        "title": "Break in the center",
        "path": "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5",
        "goal": "Turn the quiet c3 move into a central break.",
        "question": "Which piece is attacked by the pawn on d5?",
        "right": "The knight on f6.",
        "wrong": "The rook on h8.",
        "why": "After exd5 your pawn attacks f6. If the knight takes it, look for castling and pressure on the open e-file.",
        "id": "italian-1-full",
        "notes": [
          "Prepare d4. A pawn on c3 can replace the d-pawn after an exchange.",
          "Black attacks e4. Can you make a bigger threat?",
          "Hit the bishop on c5 while challenging e5.",
          "The e-pawn captures, leaving a target on d4.",
          "Take back with the c-pawn. You now have two central pawns.",
          "The bishop checks along b4–c3–d2–e1.",
          "Block the check and offer to trade bishops.",
          "Black removes the blocker with check.",
          "Develop the b1 knight while recapturing. Keep the f3 knight near your king.",
          "Black forks the bishop on c4 and pawn on e4.",
          "Remove the fork and attack the f6 knight."
        ]
      },
      {
        "title": "The quiet Italian",
        "path": "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6 c3 O-O Re1 a6 Bb3",
        "goal": "Protect e4 first. Build toward d4 without opening the center too soon.",
        "question": "Why retreat the bishop to b3?",
        "right": "Keep the diagonal to f7 and step away from a tempo attack by …d5.",
        "wrong": "Defend e4 directly.",
        "why": "The bishop still eyes f7. Now …d5 would no longer attack both the bishop and e4.",
        "id": "italian-2-full",
        "notes": [
          "Protect e4 with a pawn and give the c1 bishop a way out.",
          "Black points a bishop at f2.",
          "Castle before opening the center.",
          "Black secures e5 and frees the c8 bishop.",
          "Give the d-pawn support before pushing it.",
          "The black king moves away from the center.",
          "The rook guards e4 so the d-pawn will be free to move.",
          "Black prepares queenside space with …b5.",
          "Keep the bishop on the long diagonal and out of reach of …d5."
        ]
      }
    ]
  },
  {
    "id": "caro",
    "name": "Caro-Kann Defense",
    "side": "b",
    "goal": "Challenge the center and free the light bishop.",
    "chapters": [
      {
        "title": "Two pawns working together",
        "path": "e4 c6 d4 d5",
        "goal": "Use the c-pawn to support the break against e4.",
        "question": "Why start with …c6?",
        "right": "It backs up …d5.",
        "wrong": "It attacks e4 immediately.",
        "why": "From c6 the pawn controls d5. Your next pawn move attacks e4.",
        "id": "caro-0"
      },
      {
        "title": "Challenge the pawn chain",
        "path": "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 Be3 cxd4 Nxd4 Nxd4 Bxd4 Ne7",
        "goal": "Free the bishop before building your pawn chain. Then attack d4.",
        "question": "What is the knight on e7 preparing?",
        "right": "A move to c6 to attack the bishop on d4.",
        "wrong": "A check on f3 next move.",
        "why": "The e7 knight can head for c6. It would attack both the bishop on d4 and the advanced e5 pawn.",
        "id": "caro-1-full",
        "notes": [
          "Develop the bishop before …e6 shuts it in.",
          "White adds protection to d4.",
          "Strengthen d5 now that the bishop is outside.",
          "White clears the way to castle.",
          "Attack the base of the pawn chain on d4.",
          "White secures the king.",
          "Add a second attacker on d4.",
          "White supports d4 again.",
          "Trade the c-pawn for White’s central pawn.",
          "The knight recaptures and attacks the bishop on f5.",
          "Exchange the attacking knight.",
          "The bishop comes to d4.",
          "Develop toward c6, where the knight can hit d4 and e5."
        ]
      },
      {
        "title": "Develop against the Exchange",
        "path": "e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6",
        "goal": "Develop both knights and solve the problem of your c8 bishop.",
        "question": "Why is …e6 comfortable now?",
        "right": "The light bishop is already outside the pawn chain.",
        "wrong": "The e-pawn now attacks the white queen.",
        "why": "The bishop reached g4 before …e6. The new pawn supports d5 and frees the f8 bishop.",
        "id": "caro-2-full",
        "notes": [
          "Recapture toward the center. The c6 square is free for the knight.",
          "The bishop looks at h7.",
          "Develop with pressure on d4.",
          "White protects d4.",
          "Defend h7 and control e4.",
          "White develops on the diagonal to b8.",
          "Develop with a threat to the queen along g4–f3–e2–d1.",
          "White attacks b7 and adds pressure to d5.",
          "Cover b7 while keeping the queen connected to the center.",
          "White develops the queenside knight.",
          "Secure d5 and open a path for the f8 bishop."
        ]
      }
    ]
  },
  {
    "id": "spanish",
    "name": "Ruy Lopez",
    "side": "w",
    "goal": "Pressure e5 without rushing the exchange.",
    "chapters": [
      {
        "title": "Attack the defender",
        "path": "e4 e5 Nf3 Nc6 Bb5",
        "goal": "Look past the knight to the pawn it protects.",
        "question": "What is the bishop pressuring?",
        "right": "The knight defending e5.",
        "wrong": "The pawn on f7 directly.",
        "why": "The knight on c6 protects e5. It is not pinned to the king because d7 is still occupied.",
        "id": "spanish-0"
      },
      {
        "title": "Make room for the bishop",
        "path": "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3",
        "goal": "Keep the Spanish bishop alive and prepare d4.",
        "question": "Which piece does h3 keep off g4?",
        "right": "The bishop on c8.",
        "wrong": "The knight on c6.",
        "why": "The c8 bishop has a clear route to g4. Preventing that pin helps the f3 knight support d4.",
        "id": "spanish-1-full",
        "notes": [
          "Stay on the diagonal to c6.",
          "The knight attacks e4.",
          "Get the rook onto f1 so it can reach e1.",
          "Black develops and prepares to castle.",
          "Guard e4 with the rook.",
          "The b-pawn chases your bishop.",
          "Switch targets. The bishop now looks toward f7.",
          "Black reinforces e5.",
          "Support d4 and clear c2 for your bishop.",
          "The black king reaches safety.",
          "Prevent …Bg4 before advancing the d-pawn."
        ]
      },
      {
        "title": "Trade into the Berlin",
        "path": "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3",
        "goal": "Open the center while Black’s king is still on e8.",
        "question": "Why is development urgent after the queen trade?",
        "right": "Black’s king is exposed and the b1 knight is still home.",
        "wrong": "White can still castle queenside.",
        "why": "Nc3 brings another piece into play and controls d5. Black cannot castle after moving the king.",
        "id": "spanish-2-full",
        "notes": [
          "Castle and let Black decide whether to take e4.",
          "Black grabs the pawn. The king is still in the center.",
          "Challenge e5 and clear the d-file.",
          "Black attacks the bishop from d6.",
          "Give up the bishop to damage Black’s pawns.",
          "The d-pawn recaptures and leaves the d-file.",
          "Win back the pawn and open the d-file for the queens.",
          "The knight leaves d6 and attacks e3 and d4.",
          "Trade queens with check while the d-file is clear.",
          "The king recaptures and loses castling rights.",
          "Develop the last knight and control d5."
        ]
      }
    ]
  },
  {
    "id": "sicilian",
    "name": "Sicilian Defense",
    "side": "b",
    "goal": "Trade a flank pawn for a central pawn.",
    "chapters": [
      {
        "title": "Challenge d4",
        "path": "e4 c5 Nf3 d6",
        "goal": "Contest d4 from the side, then cover e5 before developing the knight.",
        "question": "What does …d6 add?",
        "right": "Control of e5.",
        "wrong": "An attack on f3.",
        "why": "The pawn on d6 guards e5 and clears d7 for the c8 bishop.",
        "id": "sicilian-0"
      },
      {
        "title": "Build the Dragon",
        "path": "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6",
        "goal": "Trade on d4, then bring the bishop to g7.",
        "question": "Which targets does …Nc6 attack?",
        "right": "The knight on d4 and pawn on e5 if White advances.",
        "wrong": "The queen on d2 directly.",
        "why": "The knight on c6 adds pressure to d4 and controls e5. Watch for White castling queenside and pushing the h-pawn.",
        "id": "sicilian-1-full",
        "notes": [
          "Trade a flank pawn for a central pawn.",
          "White brings a knight into the center.",
          "Attack e4 with tempo.",
          "The new knight guards e4.",
          "Clear g7 for the bishop.",
          "White reinforces d4.",
          "The bishop waits behind the f6 knight on the long diagonal.",
          "White protects e4 and denies …Ng4.",
          "Castle before White starts a kingside attack.",
          "The queen connects with the bishop and clears d1.",
          "Develop with pressure on d4."
        ]
      },
      {
        "title": "Play the Najdorf",
        "path": "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O",
        "goal": "Stop a jump to b5, then chase the knight off d4.",
        "question": "After castling, which square should Black watch?",
        "right": "d5, which neither the e-pawn nor c-pawn can guard.",
        "wrong": "a6, which the white king attacks.",
        "why": "The pawn on e5 gained space but left d5 vulnerable. Watch for a knight landing there.",
        "id": "sicilian-2-full",
        "notes": [
          "Exchange the c-pawn for White’s d-pawn.",
          "White centralizes the knight.",
          "Make White defend e4.",
          "The c3 knight protects e4.",
          "Control b5 before chasing the d4 knight.",
          "White supports the knight on d4.",
          "Attack it with a pawn. Notice the hole left on d5.",
          "The knight retreats to b3.",
          "Develop and control d5 with the bishop.",
          "White reinforces e4 and controls g4.",
          "Clear f8 for castling.",
          "White prepares queenside castling.",
          "Secure your king. Next, watch d5 and consider queenside play."
        ]
      }
    ]
  }
];
courses[0].chapters=orderItalian(courses[0].chapters);
const lessonNames={
  "italian-0": "Start with e4, Nf3 and Bc4",
  "italian-1-full": "Play c3, then d4",
  "it-main": "Finish with Re1 and Ne4",
  "italian-2-full": "Meet …Nf6 with d3",
  "it-quiet": "Meet …Bc5 with d3",
  "it-pressure": "Challenge …Bg4 with h3",
  "it-castle": "Play c3, then d3",
  "it-center": "After …Bb6, play Nc3",
  "it-solid": "Meet …d6 with d4",
  "it-scotch": "After …exd4, push e5",
  "it-max": "Castle before e5",
  "it-knights": "Check with Bb5+ after …Na5",
  "it-ulv": "Retreat to f1 after …b5",
  "it-liver": "Sacrifice on f7 with Nxf7",
  "it-lolli": "Play d4 instead of Nxf7",
  "it-trax": "Answer …Bc5 with Bxf7+",
  "it-blackburne": "Take on d4 with Nxd4",
  "it-rousseau": "Meet …f5 with d4",
  "it-evans": "After …Ba5, push d4",
  "it-evans2": "After …Bc5, push d4",
  "it-decline": "Chase …Bb6 with a4",
  "it-hungary": "Meet …Be7 with d4",
  "it-paris": "Recapture with Nxd4",
  "it-early": "Play Nc3, then Nd5",
  "caro-0": "Play …c6, then …d5",
  "caro-1-full": "Meet e5 with …Bf5",
  "caro-2-full": "Attack the knight with Bb5",
  "spanish-0": "Pin the knight with Bb5",
  "spanish-1-full": "Meet …a6 with Ba4",
  "spanish-2-full": "Castle after …Nf6",
  "sicilian-0": "Play …c5, then …d6",
  "sicilian-1-full": "Prepare …Bg7 with …g6",
  "sicilian-2-full": "Play …a6, then …e5"
};
for(const c of courses)for(const l of c.chapters){
 l.variation=l.title;
 l.title=lessonNames[l.id]||l.title;
 l.moves=l.path.split(' ');
 l.name='Course · '+l.title;
}
export function schedule(previous,clean,now=Date.now()){
 const level=clean?Math.min((previous?.level||0)+1,4):0;
 return {level,clean,at:now,due:now+[10/1440,1,3,7,14][level]*86400000};
}
