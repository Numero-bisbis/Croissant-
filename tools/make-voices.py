"""Records voice clips with Microsoft's neural voices (via the edge-tts package).
Usage: python3 tools/make-voices.py LIST.json OUT_DIR [--max N]
LIST.json comes from tools/audio-list.js. Clips go to OUT_DIR/<voice>/<key>.mp3 and
OUT_DIR/<voice>/have.txt lists the clips that exist, which the app reads.
Only missing clips are recorded. Exits 3 when clips are still missing (stopped at --max, or some failed), so it can be run again.
Exits 4 when the service kept refusing requests (40 failures in a row)."""
import asyncio, json, os, shutil, subprocess, sys
import edge_tts

RATE = "-5%"
CONC = 6
# trims the silence the service adds around each clip, keeping a tiny lead-in
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,adelay=60,apad=pad_dur=0.15"

def main():
    args = sys.argv[1:]
    mx = 10**9
    if "--max" in args:
        i = args.index("--max"); mx = int(args[i + 1]); del args[i:i + 2]
    lst = json.load(open(args[0])); out = args[1]
    ff = shutil.which("ffmpeg")
    todo = []
    for code, v in lst.items():
        d = os.path.join(out, v["voice"]); os.makedirs(d, exist_ok=True)
        for key, text in v["items"]:
            if not os.path.exists(os.path.join(d, key + ".mp3")):
                todo.append((v["voice"], d, key, text))
    # take the languages in turn, so one slow voice (Danish) never holds up a new language's first clips
    by = {}
    for t in todo: by.setdefault(t[0], []).append(t)
    queues = sorted(by.values(), key=len); todo = []
    while any(queues):
        for q in queues:
            if q: todo.append(q.pop(0))
    left = max(0, len(todo) - mx); todo = todo[:mx]
    print(f"recording {len(todo)} clips, {left} more after this run", flush=True)
    done = [0]; failed = [0]; streak = [0]

    async def one(sem, voice, d, key, text):
        async with sem:
            tmp = os.path.join(d, key + ".tmp.mp3"); dst = os.path.join(d, key + ".mp3")
            if streak[0] >= 40:  # service is refusing us; stop and let a later run continue
                return
            for attempt in range(6):
                try:
                    await asyncio.wait_for(edge_tts.Communicate(text, voice, rate=RATE).save(tmp), 30)
                    if os.path.getsize(tmp) < 500: raise RuntimeError("empty clip")
                    break
                except Exception as e:
                    if attempt == 5:
                        failed[0] += 1; streak[0] += 1; print("failed:", voice, text[:40], e, flush=True)
                        if os.path.exists(tmp): os.remove(tmp)
                        return
                    await asyncio.sleep(1.5 * (attempt + 1))
            if ff:  # smaller files without the padding, same quality for speech
                try:
                    ok = subprocess.run([ff, "-nostdin", "-v", "error", "-y", "-i", tmp, "-af", TRIM, "-ac", "1", "-b:a", "32k", dst], stdin=subprocess.DEVNULL, timeout=60).returncode == 0
                except Exception:
                    ok = False
                if ok: os.remove(tmp)
                else: os.replace(tmp, dst)
            else:
                os.replace(tmp, dst)
            done[0] += 1; streak[0] = 0
            if done[0] % 250 == 0: print(f"{done[0]}/{len(todo)}", flush=True)

    async def run():
        sem = asyncio.Semaphore(CONC)
        await asyncio.gather(*(one(sem, *t) for t in todo))
    if todo: asyncio.run(run())
    for code, v in lst.items():
        d = os.path.join(out, v["voice"])
        keys = sorted(f[:-4] for f in os.listdir(d) if f.endswith(".mp3") and not f.endswith(".tmp.mp3"))
        open(os.path.join(d, "have.txt"), "w").write("\n".join(keys))
    print(f"recorded {done[0]}, failed {failed[0]}", flush=True)
    if streak[0] >= 40: sys.exit(4)
    sys.exit(3 if left or failed[0] else 0)

main()
