"""Levels raw takes and writes MP3s. Effects: trim silence, level by mean volume, keep the 3 best takes.
Usage: python3 tools/audio/level.py <raw dir> <out dir>"""
import subprocess, sys, re, os, glob, json
raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
def run(*a): return subprocess.run(a, capture_output=True, text=True)
def vol(f, pre=None):
    af = (pre + ',' if pre else '') + 'volumedetect'
    e = run('ffmpeg', '-hide_banner', '-i', f, '-af', af, '-f', 'null', '-').stderr
    m = re.search(r'mean_volume: (-?[\d.]+)', e); p = re.search(r'max_volume: (-?[\d.]+)', e)
    return (float(m.group(1)), float(p.group(1))) if m and p else (-99, -99)
def dur(f):
    return float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout or 0)
report = {}
TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.15,areverse'
ids = sorted({re.match(r'sfx-(.+)-\d+\.flac', os.path.basename(f)).group(1) for f in glob.glob(raw + '/sfx-*.flac')})
for i in ids:
    takes = []
    for f in sorted(glob.glob(f'{raw}/sfx-{i}-*.flac')):
        mean, peak = vol(f, TRIM)
        takes.append((f, mean, peak))
    good = [t for t in takes if t[1] > -45]  # quieter than this is a failed take
    good.sort(key=lambda t: -(t[2] - t[1]))   # prefer punchier takes (higher crest)
    report[i] = []
    for n, (f, mean, peak) in enumerate(good[:3]):
        gain = min(-20 - mean, -1 - peak)
        o = f'{out}/{i}-{n}.mp3'
        run('ffmpeg', '-y', '-hide_banner', '-i', f, '-af', f'{TRIM},volume={gain:.1f}dB,afade=t=in:d=0.005', '-ac', '1', '-ar', '44100', '-b:a', '96k', o)
        d = dur(o); fo = max(d - 0.08, 0)
        report[i].append({'file': os.path.basename(o), 'src': os.path.basename(f), 'mean_in': mean, 'peak_in': peak, 'gain': round(gain, 1), 'seconds': round(d, 2)})
for f in sorted(glob.glob(raw + '/music-*.flac')):
    i = re.match(r'music-(.+)\.flac', os.path.basename(f)).group(1)
    o = f'{out}/music-{i}.mp3'
    d = dur(f)
    run('ffmpeg', '-y', '-hide_banner', '-i', f, '-af', f'loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=in:d=0.4,afade=t=out:st={d-2.5:.1f}:d=2.5', '-ar', '44100', '-b:a', '128k', o)
    mean, peak = vol(o)
    report['music-' + i] = [{'file': os.path.basename(o), 'seconds': round(dur(o), 1), 'mean_out': mean, 'peak_out': peak}]
json.dump(report, open(out + '/report.json', 'w'), indent=1)
for k, v in report.items(): print(k, len(v), [ (x.get('seconds'), x.get('mean_in', x.get('mean_out'))) for x in v])
