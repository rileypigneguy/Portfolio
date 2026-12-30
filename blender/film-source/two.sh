export NODE_PATH=$(npm root -g)
while pgrep -f three.sh >/dev/null; do sleep 2; done
cd /tmp/f3
go(){ F=$1 R=$2 L=$3; N=$((L*60)); Q=$((N/4)); ps=""; for i in 0 1 2 3; do FILM=$F node shoot2.js $R film $((i*Q)) $((i*Q+Q)) p-$F-$i.mp4 & ps="$ps p-$F-$i.mp4"; done; wait; bash cut.sh $F $L $ps; echo "OK $F $(date +%T)"; }
go chairs room-nightjar 19; go cafe room4k 20; bash /tmp/cut/run.sh; echo EVERYTHING $(date +%T)
