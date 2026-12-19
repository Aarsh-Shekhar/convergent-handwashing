# Development guide

Every command for running, training and calibrating the system. The overview is in the [main README](../README.md).

## Start here

| You want to… | Do this |
|---|---|
| **Set up a laptop** (macOS Apple Silicon or Intel; ~15 min, unattended) | double-click `launch/SETUP_MAC.command` (or `bash launch/SETUP_MAC.command`). It installs `uv` + Python 3.11 + every package from `uv.lock`, writes `.env` with random tokens, fetches model artifacts, runs the test-suite and a full sample replay. Check `setup_log.txt` ends with `Setup finished successfully`. Linux: `make install && make models && make test`. |
| **Hardware day** (Pi + camera + projector arrive) | follow `docs/hardware/HARDWARE_DAY_RUNBOOK.md`: laptop `bash launch/START_LAPTOP.command`; Pi `bash scripts/pi/install_pi.sh <LAPTOP_IP> <DEVICE_TOKEN>`. That is the whole bring-up. |
| **See the projected germs on your own webcam** | `.venv/bin/python -m convergent.cli camera --device 1 --show --projection` (click PROJECTION or press P; `docs/PROJECTION_GRAPHICS.md`) |
| **See it run without hardware** | terminal 1 `bash launch/START_LAPTOP.command`; terminal 2 `.venv/bin/python -m convergent.cli pi-emulator --video data/samples/handwashing_missing_step.mp4 --max-frames 300` |
| **Run the pipeline on a video** | `.venv/bin/python -m convergent.cli replay --video <mp4> --save-results --backend inprocess` → `runs/<session>/` |
| **Check which models are loaded** | `.venv/bin/python -m convergent.cli models` |
| **Record our own clips / retrain** | `convergent record` (see `docs/RECORDING_GUIDE.md`) → `scripts/extract_landmarks_v2.py` → `scripts/train_temporal_v2.py --install` → `scripts/benchmark_recognition.py --rounds <held-out>`; side resolver: `scripts/train_side_resolver.py` |
| **Check the model still gives the known answer** | `make accept` (1 min) |
| **Evaluate / ablate branches on a labelled video** | `scripts/evaluate_models.py --config configs/evaluation.yaml --video <mp4> --reference <json> --ablation --out runs/evaluation.json` |
| **Build the game layer** | `docs/GAMIFICATION_HANDOFF.md`, `docs/API.md` (REST + WebSocket contracts) |
| **See what's done and what's left** | `docs/notes/TEAM_HANDOFF.md` |

Every command below is real (`.venv/bin/python -m convergent.cli --help`):

| Task | Command |
|---|---|
| Install | `launch/SETUP_MAC.command` (macOS) · `make install` (Linux) · `make install-legacy` (adds TensorFlow for the S-Kia legacy checkpoint) · `scripts/pi/install_pi.sh` (Raspberry Pi) |
| Start everything for the Pi | `bash launch/START_LAPTOP.command` (= backend + `convergent network --backend http --save-results`) |
| Backend only | `.venv/bin/python -m convergent.cli backend` (SQLite) · `make db-up` then `CONVERGENT_DATABASE_URL=postgresql+psycopg://convergent:convergent@localhost:5432/convergent` |
| Prerecorded-video inference | `.venv/bin/python -m convergent.cli replay --video <mp4> --save-results [--backend http]` |
| Local webcam inference | `.venv/bin/python -m convergent.cli camera --show` |
| Pipeline on the Pi stream | `.venv/bin/python -m convergent.cli network --port 8765 --save-results --backend http` |
| Simulated Pi agent | `.venv/bin/python -m convergent.cli pi-emulator --url ws://127.0.0.1:8765 --video data/samples/handwashing_missing_step.mp4` |
| Real Pi agent (on the Pi) | `python -m convergent.pi_agent --config ~/pi_agent.yaml` (installed as a systemd service by `install_pi.sh`) |
| Projection calibration | `.venv/bin/python -m convergent.cli calibrate synthetic` · `… calibrate pattern --kind chessboard` · `… calibrate from-images --images cam1.jpg …` · `… calibrate from-pairs --pairs pairs.json --image-size 640 480` |
| Model evaluation (with ablation) | `.venv/bin/python scripts/evaluate_models.py --config configs/evaluation.yaml --video <mp4> --reference <json> --ablation --out runs/evaluation.json` |
| Train the recognition model the pipeline uses (`temporal_v2`) | `scripts/extract_landmarks_v2.py` → `scripts/train_temporal_v2.py --install` → `scripts/benchmark_recognition.py` (see `docs/MODEL_INTEGRATION.md`, results in `docs/TEST_RESULTS.md` §7) |
| Train the technique model / side resolver | `scripts/train_temporal_v2.py` (see `CLAUDE.md` commands) · `scripts/train_side_resolver.py` · legacy v1 LSTM: `scripts/sweep_lstm.py` |
| Train YOLO (optional branch, GPU recommended) | `.venv/bin/python scripts/train_yolo.py --dataset <HandWashDataset_yoloFormat> --epochs 100 --out runs/yolo_handwash` |
| Artifact status | `.venv/bin/python -m convergent.cli models` |
| All tests / lint | `make test` · `make lint` |

## Source layout

```
src/convergent/
  common/         shared types, config, timestamps, logging
  vision/         frame sources, hand tracking, left/right identity, light fix, overlays
  detection/      temporal_v2 recognizer, side resolver, fusion, event detection, older models
  regions/        which part of each hand was scrubbed, and for how long
  scoring/        wash score, wash sessions, progression
  projection/     calibration, germ scenes, sprites
  backend/        FastAPI app, database models, migrations, routes, services
  communication/  wire format and device gateway
  pi_agent/       camera capture, streaming and drawing on the Raspberry Pi
  pipeline.py     runs all of it once per frame
  cli.py          commands
```
