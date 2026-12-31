"""What the page would hear while the first record plays, 60 times a second, for filming without sound.
The same sums as `listen` in demos/dj/sound.js. Writes /tmp/sc/dj-heard.json."""
import subprocess, json, numpy as np
R = 44100; N = 2048
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '/home/user/Portfolio/demos/dj/records/folding-chair.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.float32); first = np.argmax(np.abs(x[:6000]) > .04); x = x[first:]
B = [40, 110, 220, 480, 1300, 3600, 12000]; win = np.blackman(N); hz = R/N; smooth = np.zeros(N//2+1)
peaks = np.full(6, .2); floors = np.zeros(6); bands = np.zeros(6); level = 0; dt = 1/60; out = []
for i in range(int(len(x)/R*60)):
    e = int(i*R/60)+N; s = x[max(0, e-N):e]; s = np.pad(s, (N-len(s), 0))
    smooth = .35*smooth+.65*np.abs(np.fft.rfft(s*win))/N
    byte = np.clip((20*np.log10(smooth+1e-9)+100)/70, 0, 1)
    l = min(1, float(np.sqrt(np.mean(s[-1024:]**2)))*2.6); level += (l-level)*(1-np.exp(-dt/(.012 if l > level else .14)))
    for b in range(6):
        a = max(1, round(B[b]/hz)); z = max(a+1, round(B[b+1]/hz)); top = byte[a:z].mean()**1.6
        peaks[b] = max(top, peaks[b]-dt*.05, .12); floors[b] += (top-floors[b])*(.4 if top < floors[b] else 1-np.exp(-dt/2.5))
        v = min(1, max(0, (top-floors[b])/max(.06, peaks[b]-floors[b]))); bands[b] += (v-bands[b])*(1-np.exp(-dt/(.014 if v > bands[b] else .13)))
    out.append([round(level, 3), *[round(float(b), 3) for b in bands]])
json.dump(out, open('/tmp/sc/dj-heard.json', 'w')); print(len(out), np.array(out).mean(0).round(2))
