#include "../lib/bbl.asm"
ct:                     Count
.     +4                

<BLOCK>                 Line 3
                        PRINT AR Format Code
.03 b010 001 000 000 000 000 000 000 000 00

<BLOCK>                 Line 2
                        Print Line 19 format code
.03 b000 001 000 000 000 000 000 000 000 00

<BLOCK>                 Line 1, Initial Population

#define ALIVE b0 0000000 0 0000001 00 00000 00000 0

.10
.   ALIVE
.
.   ALIVE
.   ALIVE
.   ALIVE
.   ALIVE
.   ALIVE
.   ALIVE

.55 ALIVE
.   ALIVE
.   ALIVE
.
.   ALIVE
.   ALIVE
.   ALIVE

<BLOCK>                 LINE 0
#define ALIVE b0 0000000 0 0000001 00 00000 00000 0

.00 .  .st.st.0.21.31   GOTO 0:st

# The last cell is at position 75. Sum the five-
# neighborhood centered on it, and use the result
# as the destination in Jump Table
su:                     SuM the 5 cells surrounding 75
.70 .  .L1.L2.1.29.28   0 -> AR
.L2 . u.L6.L7.1.18.29   Sum 73, 74, _75_, 76, 77 to AR
                        Jump to the instruction at Jump Table + AR
.L7 .  .L1.L2.1.00.29   Add following instruction to AR
.   .  .L4.jt.0.00.00   Goto jt + ar
.   .  .L2.L2.0.31.31   NCAR

# Each five-neighborhood sum directly indicates the
# new state except two. Two inverts the current cell
# state.. Note the one N = CC
jt:                     Jump Table
.L4 .  .  .cw.0.29.28   0 Dead, Clear AR
.   .  .  .cw.0.29.28   1 Dead
.   .  .  .cc.0.00.00   2 Check Cell ****
.   .  .ca.cw.0.00.28   3 Alive, Load Live value
.   .  .  .cw.0.29.28   4 Dead
.   .  .ca.cw.0.00.28   5 Alive

# Only if the five-neighborhood sum is two, go back
# around the drum, load the specific cell, and invert it.
cc:                     Check Cell
.   .  .75.  .0.18.27   Test 18.75  (Slow Path)
.   .  .ca.cw.0.00.28   If zero, Alive   
.   .  .  .cw.0.29.28   else Dead

ca:
.   ALIVE

cw:                     Cell Write
# Print the cell
#
# While AR has the ALIVE value with the 1 in the N field,
# We want the printed character to be in the most significant
# nibble for print out speed...
.   .  .L0.L0.0.28.31   Wait for IOReady before changing 19.u7
.   .  .L1.  .0.28.27   IF AR == 0:
.L2 .  .u7.01.0.28.19   THEN Copy AR to 19.u7
.   .  .u7.01.0.00.19   COPY print-out word to 19.u7
.u7   +8000000          The print-out word
.01 .  .L2.  .0.09.31   Print Line 19

# Save the cell
#
# Perform a precession of Line 18, inserting the
# value of AR at the beginning.
.04 . u.L1.  .2.18.18   PRECESS 18

# Check for new line
#
# Decrement the cell count in this generation.
# When it hits zero go to a new line, otherwise
# goto SUm to sum the next neighborhood
.%1 .  .L1.ts.7.00.30   Subtract 1 from PN...
.ev d1
.od d0
ts:
.%1 .  .L1.L3.4.26.27   IF PN == 0
.L3 .  .  .nl.0.00.00   THEN Goto New Line
.   .  .  .su.0.00.00   ELSE GOTO next SUm



st:                     STart
                        Copy initial population to line 18
.   . u.L1.  .0.01.18   Copy Population to line 18
                        Clear 19
.   .  .  .  .0.29.28   0 -> AR
.   . u.L1.nl.0.28.19   AR -> Line 19

# Start a new line. Print a line feed, reset the
# cell count, and zero out some cells
nl:                     New Line
.   .  .L0.L0.0.28.31   Wait for IOReady, for previous TYPE 19
.   .  .L2.  .0.08.31   Print AR
.%0 .  .L0.L0.0.28.31   Wait for IOReady, because subsequent code uses AR
.L1 .  .L1.su.5.00.26   Reload cell count to PN.0
.ev d71
.od d0