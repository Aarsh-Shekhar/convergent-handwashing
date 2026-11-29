"""Progress rules of the parent app (scoring/progression.py): zones, zaps, days, trouble spots, boss, badges."""

from datetime import UTC, date, datetime, timedelta

from convergent.scoring import progression as P

TZ = "America/Chicago"
ALL7 = {t: 4.0 for t in P.STEPS}
NONE = dict.fromkeys(P.STEPS, 0.0)


def wash(ended: datetime, seconds: dict[str, float] | None = None, stars: int = 3, points: int = 80, zaps: int = 0, wid: str = "") -> P.Wash:
    s = {**NONE, **(seconds or {})}
    done = sum(v >= 3.0 for v in s.values())
    return P.Wash(wash_id=wid or f"w{ended.timestamp()}", ended=ended, seconds=s, stars=stars, points=points,
                  finished=stars >= 3, steps_done=done, zaps=zaps)


def at(day: int, hour: int = 18) -> datetime:
    """A time in November 2026, given in UTC. 18:00 UTC is 12:00 in Chicago."""
    return datetime(2026, 11, day, hour, tzinfo=UTC)


# ---- zones
def test_zone_coverage_caps_at_full_and_backs_is_the_mean_of_its_two_steps():
    cov = P.coverage({**NONE, "palm_to_palm": 6.0, "back_of_hand": 3.0, "backs_of_fingers": 0.0, "thumb_rubbing": 1.5})
    assert cov["palms"] == 1.0
    assert cov["backs"] == 0.5
    assert cov["thumbs"] == 0.5
    assert cov["wrists"] == 0.0


def test_missed_zones_are_the_ones_under_full():
    assert P.missed({**ALL7, "thumb_rubbing": 2.9}) == ["thumbs"]
    assert P.missed(ALL7) == []


# ---- zaps
def test_zaps_are_steps_done_plus_a_bonus_for_a_finished_wash():
    finished = wash(at(3), {**NONE, **{t: 4.0 for t in P.STEPS[:5]}}, stars=3)
    assert P.zaps_for(finished, [], TZ, goal=6) == 5 + P.FINISH_BONUS
    half = wash(at(3), {"palm_to_palm": 4.0, "back_of_hand": 4.0}, stars=1)
    assert P.zaps_for(half, [], TZ, goal=6) == 2


def test_no_zaps_once_the_daily_goal_is_reached():
    earlier = [wash(at(3, 14 + i), zaps=8) for i in range(2)]
    w = wash(at(3, 20), ALL7, stars=5)
    assert P.zaps_for(w, earlier, TZ, goal=2) == 0
    assert P.zaps_for(w, earlier, TZ, goal=3) == 7 + P.FINISH_BONUS


def test_washes_that_earned_no_zaps_do_not_use_up_the_daily_goal():
    # a 1-star wash with no step done earns nothing, so it must not take one of the day's zap washes
    earlier = [wash(at(3, 14), stars=0), wash(at(3, 15), {"palm_to_palm": 1.0}, stars=1, zaps=0)]
    assert P.zaps_for(wash(at(3, 20), ALL7, stars=5), earlier, TZ, goal=1) == 7 + P.FINISH_BONUS


def test_a_wash_over_the_daily_goal_is_marked_capped():
    capped = wash(at(3, 20), ALL7, stars=5, zaps=0)
    assert P.wash_view(capped)["capped"] is True
    assert P.wash_view(wash(at(3, 20), ALL7, stars=5, zaps=10))["capped"] is False
    assert P.wash_view(wash(at(3, 20), stars=0, zaps=0))["capped"] is False  # nothing to earn: not capped


def test_the_daily_cap_resets_at_local_midnight_not_utc_midnight():
    # 04:00 UTC on Nov 4 is 22:00 on Nov 3 in Chicago: the same local day as the earlier wash
    earlier = [wash(at(3, 20), zaps=8)]
    assert P.zaps_for(wash(at(4, 4), ALL7, stars=5), earlier, TZ, goal=1) == 0
    # 07:00 UTC on Nov 4 is 01:00 on Nov 4 in Chicago: a new day
    assert P.zaps_for(wash(at(4, 7), ALL7, stars=5), earlier, TZ, goal=1) == 7 + P.FINISH_BONUS


# ---- days and weeks
def test_local_day_and_monday_week_start():
    assert P.local_day(at(4, 4), TZ) == date(2026, 11, 3)
    assert P.week_start(date(2026, 11, 22)) == date(2026, 11, 16)  # a Sunday belongs to the week starting Monday 16th


# ---- home
def test_home_counts_today_against_the_goal_and_clean_washes_never_reset():
    now = at(10, 23)
    washes = [wash(at(1), ALL7, stars=5, points=100), wash(at(10, 15), stars=1, points=30), wash(at(10, 16), stars=3, points=80),
              wash(at(10, 17), stars=0, points=0)]
    h = P.home(washes, now, TZ, goal=6)
    assert h["today"] == 2           # the 0-star wash does not count
    assert h["goal"] == 6
    assert h["clean_washes"] == 2    # finished washes, all time
    assert h["latest"]["wash_id"] == washes[-1].wash_id
    assert h["zap_washes_today"] == 0     # none of today's washes here earned zaps
    assert P.home([*washes, wash(at(10, 18), zaps=8)], now, TZ, goal=6)["zap_washes_today"] == 1
    # no washes today: the clean count stays where it was
    assert P.home(washes, at(20), TZ, goal=6)["clean_washes"] == 2


def test_tip_names_the_most_missed_zone_only_after_three_washes_this_week():
    thumbs_missed = {**ALL7, "thumb_rubbing": 0.0}
    two = [wash(at(10, 14 + i), thumbs_missed) for i in range(2)]
    assert P.home(two, at(10, 23), TZ, 6)["tip"] is None
    three = [*two, wash(at(10, 17), {**ALL7, "wrist_rubbing": 0.0})]
    assert P.home(three, at(10, 23), TZ, 6)["tip"]["zone"] == "thumbs"


# ---- progress
def test_week_progress_washes_per_day_average_and_trouble_spots():
    week = [wash(at(16), {**ALL7, "thumb_rubbing": 0.0}, points=60), wash(at(16, 20), ALL7, points=100),
            wash(at(18), {**ALL7, "thumb_rubbing": 1.0, "wrist_rubbing": 0.0}, points=80)]
    last_week = [wash(at(10), points=50)]
    p = P.progress([*last_week, *week], at(19, 23), TZ, goal=6, period="week")
    assert p["per_day"][:4] == [2, 0, 1, 0]          # Mon 16 .. Thu 19
    assert len(p["per_day"]) == 7
    assert p["washes"] == 3
    assert p["avg_score"] == 80
    assert p["avg_change"] == 30                     # 80 this week vs 50 last week
    spots = {s["zone"]: s["missed"] for s in p["trouble_spots"]}
    assert spots["thumbs"] == round(2 / 3, 3)
    assert spots["wrists"] == round(1 / 3, 3)
    assert "palms" not in spots                      # never missed: not a trouble spot
    assert [s["zone"] for s in p["trouble_spots"]] == ["thumbs", "wrists"]


def test_month_progress_has_one_ring_per_day():
    p = P.progress([wash(at(3)), wash(at(3, 20)), wash(at(17))], at(20), TZ, goal=4, period="month")
    assert len(p["days"]) == 30
    assert p["days"][2] == {"day": 3, "washes": 2, "fill": 0.5}
    assert p["days"][16]["washes"] == 1


def test_day_progress_shows_mean_zone_coverage_today():
    today = [wash(at(10, 15), ALL7), wash(at(10, 16), {**ALL7, "thumb_rubbing": 0.0})]
    p = P.progress(today, at(10, 23), TZ, goal=6, period="day")
    assert p["washes"] == 2
    assert p["zones"]["thumbs"] == 0.5
    assert p["zones"]["palms"] == 1.0


# ---- rewards, boss, badges
def test_zap_balance_is_earned_minus_spent_and_gunky_is_owned_from_the_start():
    r = P.rewards([wash(at(3), zaps=40), wash(at(4), zaps=30)], [{"germ": "sneezel", "spent": 50}], at(5), TZ)
    assert r["zaps"] == 20
    owned = {g["id"] for g in r["germs"] if g["owned"]}
    assert owned == {"gunky", "sneezel"}
    prickle = next(g for g in r["germs"] if g["id"] == "prickle")
    assert prickle["can_buy"] is False               # costs 50, balance 20


def test_boss_of_the_week_is_won_by_washing_its_zone_fully_enough_times():
    now = at(18)
    boss = P.boss_of_week(P.local_day(now, TZ))
    zone = P.GERMS[boss]["zone"]
    step = P.ZONES[zone][0]
    hits = [wash(at(16, 14) + timedelta(minutes=i), {**NONE, **{t: 4.0 for t in P.ZONES[zone]}}) for i in range(P.BOSS_TARGET - 1)]
    assert P.boss_status(hits, now, TZ)["won"] is False
    last_week = [wash(at(10), {step: 4.0} | {t: 4.0 for t in P.ZONES[zone]})]
    assert P.boss_status([*last_week, *hits], now, TZ)["done"] == P.BOSS_TARGET - 1  # last week's wash does not count
    st = P.boss_status([*hits, wash(at(17), {**NONE, **{t: 4.0 for t in P.ZONES[zone]}})], now, TZ)
    assert st == {"germ": boss, "zone": zone, "done": P.BOSS_TARGET, "target": P.BOSS_TARGET, "won": True}


def test_badges():
    five = [wash(at(1, 10 + i), ALL7, stars=5) for i in range(10)]
    b = {x["id"]: x["earned"] for x in P.badges(five)}
    assert b == {"first_clean": True, "perfect_10": True, "thumb_pro": False}
    assert {x["id"]: x["earned"] for x in P.badges(five[:9])}["perfect_10"] is False
    assert {x["id"]: x["earned"] for x in P.badges([])}["first_clean"] is False
    thumbs = [wash(at(2, 10) + timedelta(minutes=i), {"thumb_rubbing": 3.0}, stars=1) for i in range(20)]
    assert {x["id"]: x["earned"] for x in P.badges(thumbs)}["thumb_pro"] is True


def test_germdex_counts_how_often_each_germ_zone_was_fully_washed():
    d = P.germdex([wash(at(3), ALL7), wash(at(4), {**ALL7, "palm_to_palm": 0.0})], [], at(5), TZ)
    by = {g["id"]: g for g in d["germs"]}
    assert by["gunky"]["zapped"] == 1 and by["gunky"]["owned"] is True   # Gunky lives on palms
    assert by["sneezel"]["zapped"] == 2 and by["sneezel"]["owned"] is False
    assert d["slots"] == 12 and d["owned"] == 1


def test_a_wash_is_named_after_the_routine_closest_in_time():
    routines = [{"name": "Before breakfast", "time": "07:30", "on": True}, {"name": "Before lunch", "time": "12:00", "on": True},
                {"name": "Before dinner", "time": "18:00", "on": False}]
    assert P.label(datetime(2026, 11, 3, 12, 40), routines) == "Before lunch"
    assert P.label(datetime(2026, 11, 3, 15, 0), routines) == "Afternoon wash"  # nothing within an hour: named by time of day
    assert P.label(datetime(2026, 11, 3, 18, 0), routines) == "Evening wash"    # routine switched off
    assert P.label(datetime(2026, 11, 3, 9, 0), routines) == "Morning wash"


# ---- family rules: points, streak, map (added with the family app)
def test_points_are_the_score_capped_at_100_and_follow_the_same_daily_goal_as_zaps():
    assert P.points_for(wash(at(3), ALL7, stars=3, points=82), [], TZ, goal=6) == 82
    assert P.points_for(wash(at(3), ALL7, stars=5, points=140), [], TZ, goal=6) == 100
    assert P.points_for(wash(at(3), stars=0, points=0), [], TZ, goal=6) == 0          # nothing recognized
    assert P.points_for(wash(at(3), {"palm_to_palm": 1.0}, stars=1, points=6), [], TZ, goal=6) == 0   # no step done
    earlier = [wash(at(3, 14), zaps=8), wash(at(3, 15), zaps=8)]
    assert P.points_for(wash(at(3, 20), ALL7, points=90), earlier, TZ, goal=2) == 0   # today's goal already met
    assert P.points_for(wash(at(4, 7), ALL7, points=90), earlier, TZ, goal=2) == 90   # 01:00 next local day


def test_streak_counts_local_days_in_a_row_and_today_not_washed_yet_does_not_break_it():
    days = [wash(at(d)) for d in (1, 2, 3, 5, 6)]
    assert P.streak(days, at(6, 23), TZ) == {"current": 2, "best": 3}
    assert P.streak(days, at(7, 15), TZ) == {"current": 2, "best": 3}   # the 7th has no wash yet
    assert P.streak(days, at(8, 15), TZ) == {"current": 0, "best": 3}   # the 7th was missed
    assert P.streak([], at(8), TZ) == {"current": 0, "best": 0}
    assert P.streak([wash(at(1), stars=0)], at(1, 23), TZ)["current"] == 0   # a wash with nothing recognized is no day
    # 04:00 UTC on the 4th is still the 3rd in Chicago: the same day as the first wash, not a second one
    assert P.streak([wash(at(3)), wash(at(4, 4))], at(4, 5), TZ) == {"current": 1, "best": 1}


def test_map_places_open_at_their_wash_counts_and_only_rewarded_washes_move_it():
    def after(n: int, unrewarded: int = 0):
        return P.adventure([wash(at(1) + timedelta(hours=i), zaps=5) for i in range(n)] + [wash(at(2), zaps=0) for _ in range(unrewarded)])

    assert [s["unlocked"] for s in after(9, unrewarded=40)["stages"]] == [True, False, False, False]
    assert after(9)["next"] == {"id": "germ_jungle", "name": "Germ Jungle", "washes_left": 1}
    ten = after(10)
    assert [s["unlocked"] for s in ten["stages"]] == [True, True, False, False] and ten["stages"][0]["stones_lit"] == P.MAP_STONES
    assert after(24)["next"]["washes_left"] == 1 and after(25)["next"]["id"] == "bacteria_castle"
    done = after(50)
    assert done["next"] is None and all(s["unlocked"] for s in done["stages"])


def test_badges_with_a_timezone_add_the_streak_badge_and_progress():
    five_days = [wash(at(d), ALL7, stars=5) for d in range(1, 6)]
    b = {x["id"]: x for x in P.badges(five_days, TZ)}
    assert b["streak_5"]["earned"] is True and b["perfect_10"] == {"id": "perfect_10", "name": "Perfect 10", "earned": False, "have": 5, "need": 10}
    assert {x["id"]: x["earned"] for x in P.badges(five_days[:4], TZ)}["streak_5"] is False


def test_a_test_zap_gift_adds_to_the_balance_without_being_a_germ():
    gift = [{"germ": "_gift", "spent": -500}]
    r = P.rewards([wash(at(3), zaps=10)], gift, at(5), TZ)
    assert r["zaps"] == 510
    assert {g["id"] for g in r["germs"] if g["owned"]} == {"gunky"}
    assert P.germdex([], gift, at(5), TZ)["owned"] == 1


def test_insights_are_plain_means_and_counts_over_recognized_washes_in_the_window():
    washes = [wash(at(1), ALL7, stars=5, points=100),                                   # outside a 7-day window ending on the 10th
              wash(at(8, 14), ALL7, stars=5, points=100),                              # 08:00 Chicago: morning
              wash(at(9, 18), {**ALL7, "thumb_rubbing": 0.0}, stars=3, points=70),     # noon: midday
              wash(at(10, 18), {**ALL7, "thumb_rubbing": 1.5}, stars=3, points=76),
              wash(at(10, 19), stars=0, points=0)]                                      # nothing recognized: not measured
    r = P.insights(washes, at(10, 23), TZ, goal=2, days=7)
    assert (r["from"], r["to"], r["n"], r["not_recognized"]) == ("2026-11-04", "2026-11-10", 3, 1)
    assert r["score"] == {"mean": 82.0, "median": 76.0, "best": 100.0, "previous_mean": 100.0, "previous_n": 1, "change": -18.0}
    thumbs = next(z for z in r["zones"] if z["zone"] == "thumbs")
    assert thumbs == {"zone": "thumbs", "name": "Thumbs", "coverage": 0.5, "full": 1, "partial": 1, "missed": 1, "n": 3}
    assert next(z for z in r["zones"] if z["zone"] == "palms")["coverage"] == 1.0
    assert next(t for t in r["techniques"] if t["technique"] == "thumb_rubbing") == {"technique": "thumb_rubbing", "name": "Thumbs", "mean_s": 1.83, "done": 1, "n": 3}
    assert [d["washes"] for d in r["per_day"]] == [0, 0, 0, 0, 1, 1, 1] and r["per_day"][-1]["avg_score"] == 76.0
    assert (r["days_with_wash"], r["days_goal_met"], r["perfect"], r["finished"]) == (3, 0, 1, 3)
    assert {b["block"]: b["washes"] for b in r["by_time"]} == {"Morning": 1, "Midday": 2, "Afternoon": 0, "Evening": 0, "Night": 0}
    assert r["scrub"] == {"mean_s": 25.8, "goal_s": 20.0, "reached_goal": 3}   # (28 + 24 + 25.5) / 3


def test_insights_with_no_washes_have_no_averages_instead_of_zeros():
    r = P.insights([], at(10), TZ, goal=6, days=7)
    assert r["n"] == 0 and r["score"]["mean"] is None and r["scrub"]["mean_s"] is None
    assert all(z["coverage"] is None for z in r["zones"]) and all(d["avg_score"] is None for d in r["per_day"])


def test_each_rewarded_wash_is_one_level_in_time_order_with_a_chest_every_fifth():
    ws = [wash(at(1) + timedelta(hours=i), ALL7 if i == 2 else {"palm_to_palm": 4.0}, stars=2 + i % 3, zaps=5, wid=f"r{i}") for i in range(12)]
    a = P.adventure([*reversed(ws), wash(at(2), zaps=0, wid="extra")])
    assert [lv["wash_id"] for lv in a["levels"]] == [f"r{i}" for i in range(12)] and a["levels"][0]["n"] == 1
    assert a["levels"][2]["perfect"] and not a["levels"][0]["perfect"]
    assert a["chests_opened"] == 2 and a["chest_every"] == 5
    bay, jungle, _, castle = a["stages"]
    assert (bay["first_level"], bay["last_level"], bay["levels_done"]) == (1, 10, 10)
    assert (jungle["first_level"], jungle["last_level"], jungle["levels_done"]) == (11, 25, 2)
    assert castle["levels_done"] == 0 and castle["last_level"] == 75 and bay["germs"] == ["gunky", "smudge"]
    # past the last block the castle grows, so there is always a next level
    many = P.adventure([wash(at(1) + timedelta(minutes=i), zaps=1) for i in range(76)])
    assert many["stages"][3]["last_level"] == 80


def test_daily_quests_come_from_todays_washes_and_earn_nothing():
    zone = P.GERMS[P.boss_of_week(date(2026, 11, 4))]["zone"]
    step = P.ZONES[zone][0]
    none = P.quests([], at(4), TZ)
    assert [q["done"] for q in none["today"]] == [False, False, False] and not none["all_done"] and none["full_days_this_week"] == 0
    weak = P.quests([wash(at(4), {"palm_to_palm": 1.0} if zone != "palms" else {"wrist_rubbing": 1.0}, stars=1)], at(4, 19), TZ)
    assert [q["done"] for q in weak["today"]] == [True, False, False] and weak["today"][1]["have"] == 1
    good = P.quests([wash(at(3), {step: 3.0}, stars=4), wash(at(4), {step: 3.0}, stars=3)], at(4, 19), TZ)
    assert good["all_done"] and good["done_today"] == 3 and good["full_days_this_week"] == 2 and good["today"][2]["zone"] == zone
    # a wash with nothing recognized finishes no quest
    assert P.quests([wash(at(4), stars=0, points=0)], at(4, 19), TZ)["done_today"] == 0


def test_the_locker_opens_from_stars_germs_caught_and_days_in_a_row():
    ws = [wash(at(1 + i), stars=4) for i in range(8)]                     # 32 stars, 8 days in a row
    items = {i["id"]: i for i in P.wardrobe(ws, TZ, germs_caught=3)}
    assert [k for k, v in items.items() if v["unlocked"]] == ["cap", "bow", "shades", "scarf"]
    assert (items["party"]["have"], items["party"]["target"]) == (32, 40) and (items["star"]["have"], items["star"]["target"]) == (3, 5)
    assert P.wearable(["cap", "party", "crown", "scarf", "bow"], list(items.values())) == ["cap", "bow"]   # locked dropped, last neck item wins
    assert all(not v["unlocked"] for k, v in {i["id"]: i for i in P.wardrobe([], TZ)}.items() if k != "cap")
    assert P.wardrobe([wash(at(1), stars=0, points=0)], TZ)[1]["have"] == 0   # a wash with nothing recognized earns no stars
