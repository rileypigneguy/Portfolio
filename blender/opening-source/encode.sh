# from the filmed parts to the films on the page: <shape>-<width>.mp4, a sharp one and a lighter one each
cd /tmp/cut
enc(){ ffmpeg -v error -y -f concat -i $1.txt -vf "scale=$2:-2:flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset slow -crf $3 -tune animation -pix_fmt yuv420p -g 150 -movflags +faststart -an $1-$2.mp4; }
enc laptop 2560 21; enc laptop 1600 23; enc wide 2560 21; enc wide 1600 23; enc ultra 3200 21; enc ultra 2000 23; enc tall 1080 21; enc tall 720 24
