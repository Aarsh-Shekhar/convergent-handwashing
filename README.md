# Scrubby

**A smart sink that turns handwashing into a game for kids ages 4 to 10.**

A camera watches a child's hands and recognizes each step of the World Health Organization (WHO) handwashing routine in real time. A projector shines cartoon germs onto their hands, and the germs pop as each step gets scrubbed. Parents see how every wash went in a companion app.

🏆 **[Best Overall, Texas Convergent Demo Day, December 2026](#team)**

## Demo

<a href="https://cdn.jsdelivr.net/gh/Aarsh-Shekhar/convergent-handwashing@main/docs/demo/scrubby-demo.mp4"><img src="docs/demo/scrubby-demo.gif" width="100%" alt="Germs projected onto hands at a real sink, then a tour of the app"></a>

**[▶ Watch the full demo (45 seconds)](https://cdn.jsdelivr.net/gh/Aarsh-Shekhar/convergent-handwashing@main/docs/demo/scrubby-demo.mp4)**

<sub>The sink footage is real. The step names on screen were labeled by hand, and the score came from running our pipeline on the recorded wash afterward. The family in the app is made up.</sub>

## The app

<p align="center">
  <img src="docs/qa/screens/kid-home-390.png" width="24%" alt="Home: this week's score and what to work on">
  <img src="docs/qa/screens/kid-map-390.png" width="24%" alt="Adventure map: every wash is one level">
  <img src="docs/qa/screens/kid-learn-390.png" width="24%" alt="Learn to scrub: the spots a child misses most">
  <img src="docs/qa/screens/kid-progress-390.png" width="24%" alt="Progress: technique, wash time and washes for the day">
</p>

Kids get a map, germs to collect and a character to dress up. Parents get scores, missed spots and progress over time.

## How it works

```mermaid
flowchart LR
    A[Camera<br>Raspberry Pi] -->|video frames| B[Hand tracking<br>MediaPipe]
    B -->|21 points per hand| C[Step recognition<br>our PyTorch model]
    C --> D[Wash score<br>time per step]
    D --> E[Projector<br>germs pop on hands]
    D -->|numbers only, no video| F[Backend<br>FastAPI]
    F --> G[Kid and parent app<br>React]
```

1. **Track.** MediaPipe finds 21 points on each hand in every frame.
2. **Recognize.** Our temporal convolutional network reads the last 3.2 seconds of motion and names one of 7 washing techniques, or "not washing". It is 2.2 MB.
3. **Score.** Each step fills a 3 second timer. The wash earns 0 to 100 points and up to 5 stars.
4. **Project.** Germs are tied to a step and follow the hands. They pop as that step's timer fills.
5. **Report.** A short summary of each wash goes to the app. It holds numbers only, no video.

In this prototype, the Raspberry Pi streams the camera over the local network and a laptop does the recognition.

## Results

Tested on people the model never saw in training, running the full pipeline on a public dataset of hospital handwashing videos:

| | First models | Current model |
|---|---|---|
| Frames labeled with the right step | 22% | **75%** |
| Washing time credited to the right step | 7% | **70%** |
| Label changes per minute (the true rate is 7.8) | 248 | **24** |

Our first trained model scored 90% on held-out clips from its own dataset. On the hospital videos, the early system got only 22%. We rebuilt it around how the hands move relative to each other, trained it on more varied video, and started testing on people held out of training.

**What we haven't proven yet.** All of the training and test videos show adults. Accuracy on children, and on our own sink camera, hasn't been measured. The score measures scrubbing time, not whether hands are clean. Details are in the [model card](docs/MODEL_CARD.md).

## Engineering highlights

- **Tracking hands under a projector.** Projected colors confuse the hand tracker. We can draw on the hands in a single green and subtract that green from the camera image. In simulation, projection cut accuracy from 78% to 68%, and this brought it back to 76%. [Code](src/convergent/vision/projector_light.py)
- **Steady labels from noisy frames.** A step has to hold for half a second before it counts, and short gaps are bridged, so the timers don't flicker. [Code](src/convergent/detection/temporal.py)
- **Washes survive a dropped connection.** Finished washes wait in a queue on disk and upload when the backend is reachable. [Wash contract](docs/app/session-contract.md)
- **Testable without hardware.** A simulated Raspberry Pi streams recorded video through the same code path as the real one.

## Tech stack

| Area | Tools |
|---|---|
| Computer vision and ML | Python, PyTorch, MediaPipe, OpenCV, NumPy |
| Backend | FastAPI, WebSockets, SQLAlchemy, SQLite or PostgreSQL |
| App | React, TypeScript, Vite |
| Hardware | Raspberry Pi, Arducam camera, RIF6 Cube projector |
| Testing | pytest, Vitest, Playwright, Ruff |

## Try it

You need macOS, and [Node.js](https://nodejs.org) for the app.

```bash
git clone https://github.com/Aarsh-Shekhar/convergent-handwashing.git
cd convergent-handwashing
bash launch/SETUP_MAC.command            # one-time setup, about 15 minutes
```

**Open the app** with a demo family, no camera needed:

```bash
bash launch/START_SCRUBBLE_DEMO.command
```

**Wash your hands at your webcam** and watch the germs pop:

```bash
.venv/bin/python -m convergent.cli camera --device 0 --show --projection
```

If it opens the wrong camera, try `--device 1`.

Linux, Windows, Raspberry Pi and training commands are in the [development guide](docs/DEVELOPMENT.md).

## Repository guide

| Folder | What's inside |
|---|---|
| [`src/convergent/`](src/convergent) | Hand tracking, recognition, scoring, projection, backend and Raspberry Pi code |
| [`web/`](web) | Kid and parent app |
| [`models/`](models) | Trained models, small enough to ship in the repo |
| [`scripts/`](scripts) | Training, evaluation and calibration |
| [`tests/`](tests) | Unit, integration and regression tests |
| [`configs/`](configs) | Pipeline settings |
| [`launch/`](launch) | One-click setup and start scripts for macOS |
| [`docs/`](docs) | [Architecture](docs/ARCHITECTURE.md), [model card](docs/MODEL_CARD.md), [API](docs/API.md) and more |

## Team

<p align="center">
  <img src="docs/demo/team-best-overall.jpg" width="80%" alt="The Scrubby team holding the Best Overall prize check">
  <br><em>The Scrubby team after winning Best Overall, December 8, 2026.</em>
</p>

Built by a [Texas Convergent](https://txconvergent.org) team at UT Austin. Code in this repository is by:

- **Andrew Meng** ([@drewthedude24](https://github.com/drewthedude24)): current recognition model, wash scoring, tracking under projection, germ scene, first parent app and its backend
- **Aarsh Shekhar** ([@Aarsh-Shekhar](https://github.com/Aarsh-Shekhar)): core pipeline, side detection, Raspberry Pi code, first germ graphics, kid and parent app
- **Bryan Wang**: product and user research, Windows support

Third-party models, datasets and licenses are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
