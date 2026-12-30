cd /tmp/op
run(){ while pgrep -f "sets.py $1 1280 720 10 f/$2 0:" >/dev/null; do sleep 5; done; for r in $3; do OMP_NUM_THREADS=2 /tmp/bv/bin/python sets.py $1 1280 720 10 f/$2 $r >> $2.log 2>&1; done; echo done > $2.done; }
run shop s "9:97:2 165:260:2" & run night n "49:135:2" & wait
