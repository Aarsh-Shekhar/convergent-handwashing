# Documentation

New here? Read [ARCHITECTURE.md](ARCHITECTURE.md), then [MODEL_CARD.md](MODEL_CARD.md).

## System

| Doc | What it covers |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Processes, data flow and the contracts between parts |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Every run, train, evaluate and calibrate command |
| [API.md](API.md) | REST and WebSocket endpoints |
| [GAMIFICATION_HANDOFF.md](GAMIFICATION_HANDOFF.md) | The live feed and score that the game reads |
| [PROJECTION_GRAPHICS.md](PROJECTION_GRAPHICS.md) | How germs are drawn on moving hands |

## Recognition model

| Doc | What it covers |
|---|---|
| [MODEL_CARD.md](MODEL_CARD.md) | One page: data, accuracy, known limits |
| [TEST_RESULTS.md](TEST_RESULTS.md) | Full measurements and how they were taken |
| [MODEL_INTEGRATION.md](MODEL_INTEGRATION.md) | How each model plugs into the pipeline |
| [RECORDING_GUIDE.md](RECORDING_GUIDE.md) | Recording new training data and retraining |

## Folders

| Folder | What it covers |
|---|---|
| [app/](app) | Kid and parent app: [overview](app/SCRUBBLE_APP.md), [design spec](app/design-spec.md), [demo runbook](app/demo-runbook.md), [wash contract](app/session-contract.md), [art sources](app/art-manifest.md) |
| [hardware/](hardware) | Raspberry Pi, camera and projector: [Pi setup](hardware/PI_SETUP.md), [calibration](hardware/CALIBRATION.md), [arrival checklist](hardware/HARDWARE_ARRIVAL_CHECKLIST.md), [bring-up runbook](hardware/HARDWARE_DAY_RUNBOOK.md) |
| [notes/](notes) | Dated working notes, some out of date: [decision log](notes/NOTES.md), [user research](notes/RESEARCH.md), [status](notes/IMPLEMENTATION_STATUS.md), [team handoff](notes/TEAM_HANDOFF.md), [pitch material](notes/PITCH_INFO.md), [repo audit](notes/scrubble-repo-audit.md) |
| [demo/](demo) | [Demo video](demo/scrubby-demo.mp4), its preview, the team photo, and saved pipeline output from recorded washes |
| [qa/screens/](qa/screens) | App screenshots written by the browser tests |
