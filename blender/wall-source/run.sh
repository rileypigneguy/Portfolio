# films both cuts, joins the end into the start with a short dissolve (so the film begins at 0.5 s of the tour), and encodes a sharp and a light copy of each
cd /tmp/wall; export NODE_PATH=/opt/node22/lib/node_modules
for w in ${*:-wide tall}; do
 n=0; for x in "0 6.5" "6.5 13" "13 19" "19 end"; do echo $w video $x $w-$n.mp4; n=$((n+1)); done | xargs -P4 -L1 node shoot.js
 printf "file $w-0.mp4\nfile $w-1.mp4\nfile $w-2.mp4\nfile $w-3.mp4\n" > $w.txt; ffmpeg -v error -y -f concat -i $w.txt -c copy $w-all.mp4
 L=$(node -p "require('./tour.js')($([ $w = tall ] && echo true || echo false)).end-1")
 for o in $([ $w = tall ] && echo 1080 720 || echo 2400 1280); do q=26; case $o in 1080|1280) q=25;; esac
 ffmpeg -v error -y -i $w-all.mp4 -filter_complex "[0]split[a][b];[a]trim=start=0.5,setpts=PTS-STARTPTS,fps=30,settb=1/30[a];[b]trim=end=0.5,setpts=PTS-STARTPTS,fps=30,settb=1/30[b];[a][b]xfade=duration=0.5:offset=$L,scale=$o:-2:flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset slow -crf $q -tune animation -pix_fmt yuv420p -g 150 -movflags +faststart -an $w-$o.mp4; done
done; ls -la *-????.mp4 *-720.mp4; echo DONE
