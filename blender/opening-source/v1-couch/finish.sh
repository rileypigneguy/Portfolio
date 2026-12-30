# Every second frame is rendered, and every frame where the camera moves fast. The rest are worked out from their
# neighbours. usage: finish.sh n|s
cd /tmp/op; k=$1
rm -rf m$k; mkdir m$k; i=0; for f in $(ls f/$k*[02468].jpg); do ln -s ../$f m$k/$(printf %04d $i).jpg; i=$((i+1)); done
S="scale=1920:1080:flags=lanczos"
ffmpeg -v error -y -framerate 12 -i m$k/%04d.jpg -vf "tpad=stop=6:stop_mode=clone,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,$S" -start_number 0 -q:v 2 g/$k%04d.jpg
ls f/$k*[13579].jpg | xargs -P4 -I{} sh -c 'ffmpeg -v error -y -i {} -vf '$S' -q:v 2 g/$(basename {})'
ls g/$k* | wc -l
