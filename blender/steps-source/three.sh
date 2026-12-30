cd /tmp/hw
for t in "nightjar barber 2" "nightjar barber 3" "cafe cafe 3"; do set -- $t; STEP=$3 /tmp/bv/bin/python steps.py $1 1200 64 /tmp/hw/f-$2$3 2>&1 | grep -E "Error|TIME"; python3 comp.py f-$2$3 $2; done; echo STEPSDONE
