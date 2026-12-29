// Independent native control stream for the departure exercise.
export const departureCommands=`cmd 0 1 1 5 57 0
cmd 0 2 1 5 57 6
advance 2200 0
cmd 2200 3 1 5 57 5
advance 2820 0
cmd 2820 4 1 5 57 5
advance 4420 0
cmd 4420 5 1 5 57 5
cmd 4420 6 1 5 14 0
advance 4545 0
cmd 4545 7 1 5 14 -1
cmd 4545 8 1 5 15 0
advance 5025 0
cmd 5025 9 1 5 14 180
advance 5181 0
cmd 5181 10 1 5 14 -1
cmd 5181 11 1 1 16 0
advance 5261 0
cmd 5261 12 1 5 15 0
cmd 5261 13 1 1 17 0
cmd 5261 14 1 1 16 0
advance 5350 0
cmd 5350 15 1 1 2 0
cmd 5350 16 1 3 3 0
advance 14500 0
save`.split('\n')
