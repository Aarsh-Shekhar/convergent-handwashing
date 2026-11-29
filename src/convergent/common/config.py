"""Typed configuration.

Configuration is layered: ``configs/*.yaml`` (committed, no secrets) + environment
variables / ``.env`` (secrets such as the backend token, DB URL). No local paths are
hard-coded; all paths are relative to the repository root or overridden by env/CLI.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def repo_root() -> Path:
    env = os.environ.get("CONVERGENT_ROOT")
    if env:
        return Path(env).resolve()
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "pyproject.toml").exists():
            return parent
    return Path.cwd()


class _Cfg(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SourceConfig(_Cfg):
    kind: Literal["video", "webcam", "network", "synthetic"] = "synthetic"
    path: str | None = None
    device_index: int = 0
    width: int = 640
    height: int = 480
    target_fps: float = 15.0
    rotation_deg: int = 0
    loop: bool = False
    max_frames: int | None = None
    synthetic_pattern: Literal["moving_hands", "blank", "noise"] = "moving_hands"
    synthetic_seed: int = 0


class TrackerConfig(_Cfg):
    backend: Literal["auto", "tasks", "solutions", "null"] = "auto"
    task_model_path: str = "models/mediapipe/hand_landmarker.task"
    num_hands: int = 2
    min_detection_confidence: float = 0.5
    min_tracking_confidence: float = 0.5
    min_presence_confidence: float = 0.5
    model_complexity: int = 1
    # MediaPipe reports handedness assuming a mirrored (selfie) image. Our faucet camera
    # produces a NON-mirrored image, so by default the raw label is swapped to obtain the
    # anatomical side. Verify on hardware (docs/MODEL_INTEGRATION.md "Handedness").
    swap_handedness: bool = True
    light_fix: bool = False  # clean the tracker's picture when it is dark, tinted, flat or grainy (vision/projector_light.py normalise_light)
    # Drop "hands" whose outline box is smaller than this share of the picture (larger side). Real hands are 0.12 or more in
    # METC, Kaggle and own rounds (0.1 percentile); a background object taken for a hand was 0.05 and earned 32 s of credit.
    min_hand_size: float = 0.10
    identity_max_jump: float = 0.35  # normalized distance for track association
    identity_max_gap_s: float = 0.5
    handedness_trust_threshold: float = 0.8
    partial_visibility_margin: float = 0.02


class HandHygieneConfig(_Cfg):
    enabled: bool = True
    model_path: str = "models/handhygiene/rf_10102024.numpy-forest.npz"
    sha256: str | None = None
    unknown_threshold: float = 0.4  # upstream: max(prob) < 0.4 -> "no step"
    feed_mode: Literal["raw_label", "anatomical"] = "raw_label"
    legacy_vote_buffer: int = 0  # 0 disables upstream 15-frame majority vote (we do temporal validation downstream)


class SkiaConfig(_Cfg):
    enabled: bool = True
    mode: Literal["temporal", "legacy", "both"] = "temporal"
    temporal_artifact_dir: str = "models/skia_temporal/current"
    legacy_model_path: str = "models/skia_legacy/generalized_lstm_model.keras"
    legacy_stats_path: str = "models/skia_legacy/legacy_scaler_stats.npz"
    window_frames: int = 16
    stride_frames: int = 1
    max_gap_s: float = 0.25
    unknown_threshold: float = 0.4
    feed_mode: Literal["raw_label", "anatomical"] = "raw_label"


class TemporalV2Config(_Cfg):
    """Hand-relative temporal classifier (detection/pair_adapter.py). Window length, classes and
    architecture come from the artifact; these are the runtime knobs only."""

    enabled: bool = True
    artifact_dir: str = "models/temporal_v2/current"
    unknown_threshold: float = 0.4
    smooth_s: float = 0.4      # time constant of the probability smoothing (0 = off)
    hold_s: float = 0.35       # keep answering this long after the last visible hand (never longer than the model was trained for)
    symmetric: bool = True     # average the prediction over both hand-slot orders


class SideResolverConfig(_Cfg):
    """Which hand receives a sided technique (detection/side_resolver.py). Sets GestureEvent.side for
    temporal_v2 events so region evidence can be attributed to a hand."""

    enabled: bool = True
    artifact_dir: str = "models/side_resolver/current"
    mirrored: bool = False   # true when the camera faces the user (image-left = user's RIGHT hand)
    min_frames: int = 6      # scored frames inside the event needed before a side is assigned
    margin: float = 0.15     # |mean P(right) - 0.5| must exceed this, else the side stays unresolved


class YoloConfig(_Cfg):
    enabled: bool = True
    weights_path: str = "models/yolo/handwash_yolov5.pt"
    sha256: str | None = None
    yolov5_repo_dir: str = "third_party/yolov5"
    img_size: int = 640
    conf_threshold: float = 0.25
    iou_threshold: float = 0.45
    every_n_frames: int = 3
    device: str = "cpu"


class FusionConfig(_Cfg):
    method: Literal["reliability_weighted", "meta"] = "reliability_weighted"
    weights: dict[str, float] = Field(
        default_factory=lambda: {"handhygiene": 1.0, "skia_temporal": 1.0, "yolo": 1.0, "temporal_v2": 1.0}
    )
    unknown_threshold: float = 0.45
    contradiction_margin: float = 0.15
    alignment_tolerance_s: float = 0.25
    max_prediction_age_s: float = 0.6
    min_branches: int = 1
    require_tracking: bool = True
    meta_model_path: str | None = None


class TemporalConfig(_Cfg):
    enter_confidence: float = 0.6
    exit_confidence: float = 0.4
    min_duration_s: float = 1.0
    max_gap_s: float = 0.5
    min_tracking_quality: float = 0.3
    merge_gap_s: float = 0.75
    duplicate_window_s: float = 1.0
    max_event_duration_s: float = 60.0


class RegionsConfig(_Cfg):
    min_sufficient_duration_s: float = 3.0
    partial_visibility_weight: float = 0.5
    use_unresolved_side_evidence: bool = False


class SoapConfig(_Cfg):
    """Binary soap/lather check for the UI (regions/foam.py SoapDetector). Unvalidated heuristic:
    bright, low-saturation pixels inside the hand outline. Never feeds score or evidence."""

    enabled: bool = True
    min_value: int = 190        # HSV V >= this ...
    max_saturation: int = 60    # ... and S <= this counts as lather
    on_threshold: float = 0.05  # smoothed lather fraction to switch on (sample clip: lather 0.03-0.14, dry hands < 0.02)
    off_threshold: float = 0.025  # ... and to switch off (hysteresis)
    min_s: float = 0.7          # must stay above on_threshold this long
    ema_s: float = 0.5          # smoothing time constant


class WashSessionsConfig(_Cfg):
    """Split a camera run into washes (scoring/wash_session.py): one saved record per wash. Off by default, so a replay,
    a benchmark or the acceptance test is still one session."""

    enabled: bool = False
    start_after_s: float = 0.5   # a hand tracked this long starts a wash
    end_after_s: float = 4.0     # no hand for this long ends it
    min_duration_s: float = 3.0  # shorter and nothing washed: a walk-by, no record


class ScoringConfig(_Cfg):
    """Wash score rules (see src/convergent/scoring/wash_score.py). First guesses: tune on real washes."""

    # Scored techniques in suggested (WHO) order. Must match detection.labels.SCORED_TECHNIQUES names.
    steps: list[str] = Field(default_factory=lambda: [
        "palm_to_palm", "back_of_hand", "interlaced_fingers", "backs_of_fingers",
        "thumb_rubbing", "fingertip_rubbing", "wrist_rubbing",
    ])
    step_min_s: float = 3.0        # validated seconds (summed across tries, either hand) for a step to count as done
    steps_required: int = 5        # steps that must be done to finish
    total_min_s: float = 20.0      # summed validated seconds across all steps needed to finish
    step_points: int = 10          # max points per step (partial credit up to step_min_s)
    time_points: int = 30          # max points for total time (caps at total_min_s)
    two_star_steps: int = 3        # 2 stars: this many steps done ...
    two_star_total_s: float = 10.0  # ... or this much total time
    backfill_s: float = 0.0        # when a step is validated, also credit up to this much of the unrecognized time just before it (recognition lag)


class SmoothingConfig(_Cfg):
    method: Literal["ema", "one_euro", "none"] = "one_euro"
    ema_alpha: float = 0.4
    one_euro_min_cutoff: float = 1.5
    one_euro_beta: float = 0.05
    one_euro_d_cutoff: float = 1.0
    max_prediction_horizon_s: float = 0.1
    reset_gap_s: float = 0.5


class GraphicsConfig(_Cfg):
    """Projected game graphics (projection/scene.py): germs on the hands, glow, step strip.
    Rendered through the same RenderCommand protocol on the Pi and in the laptop preview."""

    enabled: bool = False        # also toggled live with the P key / on-screen button in `camera --show`
    germs_per_region: int = 3
    germ_size_px: float = 20.0
    lead_ms: float = 0.0         # extrapolate hand-attached graphics by the measured capture->photon latency
    show_ui: bool = True
    ui_height_px: int = 96
    pop_s: float = 0.5
    sprite: str = "dino"
    preview_without_calibration: bool = True  # no calibration profile: map the camera view onto the full canvas (uncalibrated)
    # Projection-proof tracking (vision/projector_light.py): hand graphics use only the projector's green light and the
    # tracker removes that light from its picture. One switch for both, so palette and filter always agree.
    green_only: bool = False
    green_fit: tuple[float, float, float] = (0.416, 0.633, -3.2)  # camera green = a*R + b*B + c (scripts/fit_green.py; Mac webcam)
    green_leak: tuple[float, float] = (0.10, 0.10)  # projector green seen by the camera's red / blue (measure on hardware day)
    simulate_feedback: float = 0.0  # testing without a projector: add the previous render to the tracker's picture at this strength
    # scene (which hand graphics): coverage = germs over the whole hand that go down as each part is washed, slim top bar
    # (projection/coverage.py); dinos = the first scene, germ-dinos per region and a bottom strip (projection/scene.py)
    mode: Literal["coverage", "dinos"] = "dinos"
    hold_s: float = 0.4          # keep a lost hand's graphics this long, fading out
    flip_facing: bool = False    # palm/back come out reversed when the tracker's left/right is reversed


class ProjectorConfig(_Cfg):
    logical_width: int = 854
    logical_height: int = 480
    profile_path: str | None = "models/calibration/active_profile.json"
    smoothing: SmoothingConfig = Field(default_factory=SmoothingConfig)
    anchors: list[str] = Field(default_factory=lambda: ["hand_centroid", "fingertips"])
    test_tolerance_px: float = 2.0
    graphics: GraphicsConfig = Field(default_factory=GraphicsConfig)


class BackendClientConfig(_Cfg):
    enabled: bool = False
    base_url: str = "http://127.0.0.1:8000"
    timeout_s: float = 5.0
    batch_size: int = 32
    wash_queue: bool = True  # finished washes go through the durable upload queue (backend/outbox.py) instead of a blocking call
    live_hz: float = 5.0    # rate of `live` WebSocket messages (fused label, score, progress) posted via POST .../live; 0 = off


class PipelineConfig(_Cfg):
    source: SourceConfig = Field(default_factory=SourceConfig)
    tracker: TrackerConfig = Field(default_factory=TrackerConfig)
    handhygiene: HandHygieneConfig = Field(default_factory=HandHygieneConfig)
    skia: SkiaConfig = Field(default_factory=SkiaConfig)
    yolo: YoloConfig = Field(default_factory=YoloConfig)
    temporal_v2: TemporalV2Config = Field(default_factory=TemporalV2Config)
    side_resolver: SideResolverConfig = Field(default_factory=SideResolverConfig)
    fusion: FusionConfig = Field(default_factory=FusionConfig)
    temporal: TemporalConfig = Field(default_factory=TemporalConfig)
    regions: RegionsConfig = Field(default_factory=RegionsConfig)
    soap: SoapConfig = Field(default_factory=SoapConfig)
    scoring: ScoringConfig = Field(default_factory=ScoringConfig)
    wash_sessions: WashSessionsConfig = Field(default_factory=WashSessionsConfig)
    projector: ProjectorConfig = Field(default_factory=ProjectorConfig)
    backend: BackendClientConfig = Field(default_factory=BackendClientConfig)
    labels_path: str = "configs/labels.yaml"
    models_registry_path: str = "configs/models.yaml"
    queue_size: int = 4
    device_id: str = "laptop-dev"
    results_dir: str = "runs"
    live_status_every_s: float = 2.0  # log a one-line status this often while running (0 = off)

    @classmethod
    def load(cls, path: str | Path | None = None, overrides: dict[str, Any] | None = None) -> PipelineConfig:
        data: dict[str, Any] = {}
        if path is not None:
            with open(path, encoding="utf-8") as f:
                data = yaml.safe_load(f) or {}
        if overrides:
            data = _deep_merge(data, overrides)
        return cls.model_validate(data)


def _deep_merge(base: dict[str, Any], upd: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for k, v in upd.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


class Settings(BaseSettings):
    """Environment-driven settings (secrets live here, never in YAML)."""

    model_config = SettingsConfigDict(env_prefix="CONVERGENT_", env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./convergent_dev.db"
    api_token: str = ""  # empty => backend refuses write requests
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    log_level: str = "INFO"
    log_dir: str = "logs"
    log_max_bytes: int = 5_000_000
    log_backup_count: int = 5
    allow_unauthenticated_reads: bool = True
    retain_raw_video: bool = False
    clips_dir: str = "runs/clips"  # optional video clips shown next to a wash (<wash_id>.<label>.mp4), copied there by hand or by scripts/replay_clip.py. The station never uploads video
    demo_mode: bool = False  # a throwaway demo family: the app shows a "Demo" mark and the demo reset is allowed

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


def load_settings() -> Settings:
    return Settings()


def resolve_path(p: str | Path) -> Path:
    path = Path(p)
    return path if path.is_absolute() else repo_root() / path
