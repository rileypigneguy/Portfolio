# films all four shapes: twelve parts, four at a time, joined without loss into <shape>-raw.txt; encode.sh does the rest
cd /tmp/cut; export NODE_PATH=/opt/node22/lib/node_modules
for w in ${*:-laptop wide ultra tall}; do for x in "0 10 0" "10 20 1" "20 end 2"; do set -- $x; echo "$w video $1 $2 $w-$3.mp4"; done; printf "file $w-0.mp4\nfile $w-1.mp4\nfile $w-2.mp4\n" > $w.txt; done | xargs -P4 -L1 node shoot.js
echo DONE
