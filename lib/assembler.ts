//Assembler is too big a word for this.
//Its a .... Encoder.

/*
These are @UsagiElectric's notes from Discord

.13 s  .15.16.0.00.28    Number track checks; 111111 to AR
.16 .  .19.20.0.00.23    Format to Line 23, 3

.LL S P.TT.NN.C.SS.DD BP
     .LL  0 > Location of instruction on drum
      S   0 > ???
      P   1 > Prefix U or W, controls block command and normal command
     .TT  7 > T or LK:
            T  - Timing number, the address in the line where the operand is
            LK - Word position of the command plus K
     .NN  7 > Word location of the next instruction
     .C   3 > Characteristic, 
     .SS  5 > Source, the line where the operand is located
     .DD  5 > Destination, the line where the operand will be located
      BP  1 > Break Point, CPU pause on - here and switch in BP
*/

import * as convert from "./conversionUtils";
import { formatCommand, parseAsmProgram } from "./instructionUtils";
import * as tape from "./tapeUtils";
import { ASM, type Numbers as N } from "./AsmTypes";
import numberTrack from "./numberTrack.js";
import { preprocess, blockChop } from "./Preprocess";
import { MinimalAdder } from "./MinimalAdder";
import { disassembleWord } from "./disassembler.js";


export function pti(text: string) {
  let blocks: ASM.Line[][] = blockChop(preprocess("web.asm", text));
  let lines = [];
  let pti = numberTrack + "\n\n";
  let locToLine = new Map<number, number>();
  let hints = new Map<number, string>();

  for (let b = 0; b < blocks.length; b++) {
    //TODO Deal with line number
    let program: ASM.Line[] = parseAsmProgram(blocks[b]);

    //Build Resolved
    if (b != 0) {
      lines.push("<BLOCK>");
    }
    //Output resolved code
    for (let l of program) {
      if (ASM.isInstruction(l)) {
        lines.push(formatCommand(l));
      } else if (ASM.isConstant(l)) {
        lines.push(`.${convert.intToG15Dec(l.l)}   ${convert.g15SignedHex(l.word).padEnd(18, " ")}${l.comment}`);
      } else {
        lines.push(l.rawText);
      }
    }

    //Fill map
    for (let l of program) {
      if ( ASM.isLoc(l) ){
        locToLine.set(l.l, l.sourceLineNumber);
        if ( ASM.isInstruction(l))  
          hints.set(l.sourceLineNumber, disassembleWord(l.word, l.l) );
      }
    }

    //Order the program by location (Constants and Instructions only)
    let line: ASM.Loc[] = [];
    for (let cmd of program.filter((o: any): o is ASM.Loc => typeof o.l === "number")) {
      if (line[cmd.l] != undefined) {
        throw {line: cmd.sourceLineNumber, message: `Location ${cmd.l} duplicated. Lines ${line[cmd.l].sourceLineNumber} & ${cmd.sourceLineNumber}`};
      }
      line[cmd.l] = cmd;
    }

    let checksumLocation = -1;

    //Convert the program to an array of words at the appropriate locations
    //Also find the last unused location to store the checksum in.
    //(Not just using u7 can mean shorter tapes)
    let lineWords: N.word[] = [];
    for (let l = 0; l < 108; l++) {
      if (line[l]) {
        lineWords[l] = line[l].word;
      } else {
        lineWords[l] = 0 as N.word;
        if (checksumLocation == -1) checksumLocation = l;
      }
    }

    //Sum the words, and return that sum, negated
    //as a word.
    //
    //When inserted back into the line at a location
    //that was previously zero, the new sum of the
    //entire line should be zero.
    function sum(lineWords: N.word[]): N.word {
      const adder = new MinimalAdder();

      adder.transferToAR(0, MinimalAdder.chAD); // initialize the checksum
      for (let word of lineWords) {
        adder.addToAR(word, MinimalAdder.chAD); //add
      }
      adder.transferToAR(adder.AR, MinimalAdder.chAD); //Decomplement
      let sum = adder.AR;

      if (sum != 0) sum = sum ^ 0x01;

      return sum as N.word;
    }

    let checksum = sum(lineWords);
    if (checksumLocation == -1) {
      console.error(`Can't checksum block ${b}, no free space. ${convert.g15SignedHex(checksum)}`);
    } else {
      lineWords[checksumLocation] = checksum;
    }

    //Build PTI Paper tape image
    pti += "\n";
    pti += "# " + program[0].sourceFile + ":" + program[0].sourceLineNumber + "\n";
    pti += "# Block " + b + "\n";
    pti += tape.lineToTape(lineWords);
    pti += "\n";
  }

  let header = "";

  return {
    pti,
    resolved: lines.join("\n"),
    locToLine,
    hints
  };
}
