for n in sound danielle cafe barber painter; do /tmp/bv/bin/python scene.py $n 2000 96 /tmp/sc/F-$n 2>&1 | grep -E "Error:|TIME"; python3 comp.py $n F-$n C-$n.png; done; echo ALLDONE
