#!/bin/bash
# Plays the recorded 18 second sink wash into the running Scrubble demo, the way the station would send it.
# Start the demo first (launch/START_SCRUBBLE_DEMO.command), open the Kid view on Live, then run this.
#
# By default it sends the saved output of our real pipeline for this clip (docs/demo/feed_demo18.json), so the timing
# is the same every time. To run the pipeline itself on the clip instead:  bash launch/PLAY_DEMO_WASH.command --analyse
cd "$(dirname "$0")/.." || exit 1
CLIPS="${SCRUBBLE_CLIPS:-demo_clips}"
[ -f "$CLIPS/demo18_angle1.mp4" ] || { echo "Put demo18_angle1.mp4, demo18_angle2.mp4 and demo18_screen.mp4 in the folder $CLIPS first."; exit 1; }
[ -f .scrubble_demo_token ] || { echo "Start the demo first: bash launch/START_SCRUBBLE_DEMO.command"; exit 1; }
export CONVERGENT_API_TOKEN="$(cat .scrubble_demo_token)"
FEED="--feed docs/demo/feed_demo18.json --speed ${SCRUBBLE_SPEED:-1}"   # SCRUBBLE_SPEED=3 plays the 18 s clip in 6 s
[ "$1" = "--analyse" ] && FEED=""
.venv/bin/python scripts/replay_clip.py --url "http://127.0.0.1:${SCRUBBLE_PORT:-8010}" \
  --video "$CLIPS/demo18_angle1.mp4" --screen "$CLIPS/demo18_screen.mp4" --side "$CLIPS/demo18_angle2.mp4" $FEED
