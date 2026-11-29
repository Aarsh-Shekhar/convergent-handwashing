"""Run a recorded wash clip through the real pipeline, at the clip's own speed, and send it to the app.

    python scripts/replay_clip.py --video sink.mp4 --screen station_screen.mp4 --url http://127.0.0.1:8010

The app's Live screen fills while the clip is analysed, then the wash is saved like any other, tagged "Recorded clip".
The clip files are copied next to the wash (settings.clips_dir) so the app can show them. This copy is made here on the
laptop by this script. The station itself never uploads video.

Needs CONVERGENT_API_TOKEN (the backend's token). Nothing here is simulated: the numbers are whatever the pipeline
recognizes in the clip.

For a pitch on a slow or busy laptop the analysis can be done once and played back:

    python scripts/replay_clip.py --video sink.mp4 --save-feed feed.json      # runs the pipeline, keeps what it sent
    python scripts/replay_clip.py --video sink.mp4 --feed feed.json           # sends the same messages again, same timing

The feed is the pipeline's own output for that clip, with a new session and wash ID each time it is played.
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from convergent.backend.client import BackendClient  # noqa: E402
from convergent.common.config import load_settings, resolve_path  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--video", required=True, help="the clip the pipeline analyses (hands at the sink)")
    ap.add_argument("--screen", help="optional second clip to show next to it (the station's own screen)")
    ap.add_argument("--side", help="optional third clip (another camera angle)")
    ap.add_argument("--url", default="http://127.0.0.1:8010")
    ap.add_argument("--fast", action="store_true", help="do not wait between frames")
    ap.add_argument("--speed", type=float, default=1.0, help="play faster than the clip (2 = twice as fast). The app shows the clip at the same speed and says so")
    ap.add_argument("--label-speed", type=float, help="the speed to print on the screen, when the screen recording itself will be sped up afterwards")
    ap.add_argument("--save-feed", help="also write every live message and the wash record to this file")
    ap.add_argument("--feed", help="do not run the pipeline: send a file written by --save-feed, with its timing")
    args = ap.parse_args()
    settings = load_settings()
    if not settings.api_token:
        raise SystemExit("CONVERGENT_API_TOKEN must be set")
    client = BackendClient(args.url, settings.api_token, 5.0)
    client.health()
    clips = resolve_path(settings.clips_dir)

    def keep_clips(wash_id: str) -> None:
        clips.mkdir(parents=True, exist_ok=True)
        for kind, src in (("sink", args.video), ("screen", args.screen), ("side", args.side)):
            if src:
                shutil.copyfile(src, clips / f"{wash_id}.{kind}.mp4")

    def show(session_id: str) -> dict:
        """Copy the clip where the app can play it while it is analysed, and say so in every live message."""
        clips.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(args.video, clips / f"{session_id}.live.mp4")  # the clip being analysed (the view from above)
        return {"url": f"/clips/{session_id}.live.mp4", "rate": args.speed, "shown_rate": args.label_speed or args.speed}

    if args.feed:
        return play_feed(client, json.loads(Path(args.feed).read_text(encoding="utf-8")), keep_clips, show, args.speed)
    # the recognition models are only loaded when the clip is really analysed (playing a saved feed starts at once)
    from convergent.common.config import PipelineConfig
    from convergent.pipeline import Pipeline

    cfg = PipelineConfig.load(resolve_path("configs/development.yaml"), {
        "source": {"kind": "video", "path": args.video}, "wash_sessions": {"enabled": True},
        "backend": {"enabled": True, "base_url": args.url, "wash_queue": False}})
    pipe = Pipeline(cfg, backend_client=client, deterministic=True)
    clip = show(pipe.session_id)
    feed: list[dict] = []
    send_live, send_wash = client.post_live, client.post_wash

    def live(session_id, update):  # type: ignore[no-untyped-def]
        feed.append({"t": round((time.monotonic() - began[0]) * args.speed, 3) if began else 0.0, "live": update})
        return send_live(session_id, {**update, "clip": clip})

    def wash(record, retries=2):  # type: ignore[no-untyped-def]
        feed.append({"t": round((time.monotonic() - began[0]) * args.speed, 3) if began else 0.0, "wash": record})
        return send_wash(record, retries)

    client.post_live, client.post_wash = live, wash  # type: ignore[method-assign]
    began: list[float] = []
    first: list[float] = []

    def pace(res) -> None:  # type: ignore[no-untyped-def]
        if not first:
            first.append(res.frame.capture_ts)
            began.append(time.monotonic())
            print("first frame", flush=True)  # a recording script can start the clip's video on this line
        wait = (res.frame.capture_ts - first[0]) / args.speed - (time.monotonic() - began[0])
        if wait > 0 and not args.fast:
            time.sleep(wait)

    def keep(rec) -> None:  # type: ignore[no-untyped-def]
        keep_clips(rec.wash_id)
        print(f"wash {rec.wash_id}: {rec.score.points} points, {rec.score.stars} stars, "
              + ", ".join(f"{k} {v:.1f}s" for k, v in rec.seconds.items() if v > 0))

    pipe.on_frame, pipe.on_wash = pace, keep
    try:
        pipe.run()
    finally:
        pipe.close()
    if args.save_feed:
        Path(args.save_feed).write_text(json.dumps({"source": Path(args.video).name, "config": cfg.model_dump(mode="json"),
                                                    "models": pipe.model_versions(), "messages": feed}), encoding="utf-8")
        print(f"feed saved: {len(feed)} messages")
    return 0


def play_feed(client: BackendClient, feed: dict, keep_clips, show, speed: float) -> int:  # type: ignore[no-untyped-def]
    """Send a saved feed again with its own timing, under a new session and wash ID."""
    session = f"ses_{uuid.uuid4().hex}"
    src = feed["config"]["source"]
    client.create_session(session, f"video:{feed['source']}", src["width"], src["height"], src["target_fps"], None, feed["config"], feed["models"],
                          "video_pts", None, False, None)
    clip = show(session)
    print("first frame", flush=True)
    began = time.monotonic()
    for msg in feed["messages"]:
        time.sleep(max(0.0, msg["t"] / speed - (time.monotonic() - began)))
        if "live" in msg:
            client.post_live(session, {**msg["live"], "clip": clip})
            continue
        end = time.time()
        rec = {**msg["wash"], "session_id": session, "wash_id": f"{session}-w001"}
        rec["score"] = {**rec["score"], "session_id": session}
        stamp = lambda t: time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(t)) + f".{int(t % 1 * 1000):03d}Z"  # noqa: E731
        rec["started_utc"], rec["ended_utc"] = stamp(end - rec["duration_s"]), stamp(end)
        client.post_wash(rec)
        keep_clips(rec["wash_id"])
        print(f"wash {rec['wash_id']}: {rec['score']['points']} points, {rec['score']['stars']} stars (played from a saved feed)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
