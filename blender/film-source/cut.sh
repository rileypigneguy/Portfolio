# cut.sh name seconds parts...  joins the parts and fades the end into the first frame, so the loop has no jump
N=$1;L=$2;shift 2; for p in $@; do echo "file $p"; done > l-$N.txt
ffmpeg -v error -y -f concat -i l-$N.txt -c copy j-$N.mp4
ffmpeg -v error -y -i j-$N.mp4 -frames:v 1 f-$N.png
S=$(python3 -c "print($L-.5)")
ffmpeg -v error -y -i j-$N.mp4 -loop 1 -framerate 60 -t $L -i f-$N.png -filter_complex "[1]format=yuva444p,fade=in:st=$S:d=0.45:alpha=1[f];[0][f]overlay=shortest=1:format=yuv444,format=yuv420p" -c:v libx264 -preset veryfast -crf 8 master-$N.mp4
P="-an -pix_fmt yuv420p -movflags +faststart -colorspace bt709 -color_primaries bt709 -color_trc bt709 -preset slow -profile:v high -c:v libx264 -crf 25"; cs="out_color_matrix=bt709:out_range=tv"
ffmpeg -v error -y -i master-$N.mp4 -vf "scale=1600:900:flags=lanczos:$cs" $P d-$N.mp4 &
ffmpeg -v error -y -i master-$N.mp4 -vf "fps=30,scale=960:540:flags=lanczos:$cs" $P m-$N.mp4 & wait
ls -la d-$N.mp4 m-$N.mp4; ffprobe -v error -show_entries format=duration -of csv=p=0 d-$N.mp4
