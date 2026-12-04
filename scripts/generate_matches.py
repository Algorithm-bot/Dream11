#!/usr/bin/env python3
"""
Generate full ball-by-ball match files for all matches in index.json
(or a subset) for calibration.
"""
import json
from pathlib import Path
from collections import defaultdict, Counter

RAW_DIR = Path("C:/Dream11/data/raw")
PUBLIC_DIR = Path("C:/Dream11/public/data")
MATCHES_DIR = PUBLIC_DIR / "matches"

# Curated IDs to skip (already generated)
CURATED_IDS = {
    "335990", "392224", "829791", "1136561",
    "1216527", "1359489", "1426269", "1473441"
}

OUTCOME_CATEGORIES = [
    "dot", "1", "2", "3", "4", "6",
    "wicket", "wide", "noball", "bye", "legbye"
]

PHASES = {
    "powerplay": (1, 6),
    "middle": (7, 15),
    "death": (16, 20),
}

WICKET_BUCKETS = [
    (10, 9), (8, 7), (6, 5), (4, 3), (2, 1), (0, 0),
]

def get_phase(over: int) -> str:
    for name, (start, end) in PHASES.items():
        if start <= over <= end:
            return name
    return "unknown"

def get_wicket_bucket(wickets_in_hand: int) -> str:
    for high, low in WICKET_BUCKETS:
        if low <= wickets_in_hand <= high:
            return f"{low}-{high}"
    return "0-0"

def classify_outcome(delivery: dict) -> str:
    runs = delivery.get("runs", {})
    batter_runs = runs.get("batter", 0)
    extras = runs.get("extras", 0)
    total = runs.get("total", 0)

    if "wickets" in delivery:
        return "wicket"

    if "extras" in delivery:
        extras_detail = delivery["extras"]
        if isinstance(extras_detail, dict):
            if "wides" in extras_detail:
                return "wide"
            if "noballs" in extras_detail:
                return "noball"
            if "byes" in extras_detail:
                return "bye"
            if "legbyes" in extras_detail:
                return "legbye"

    if batter_runs == 0:
        return "dot"
    return str(batter_runs)

def is_legal_ball(delivery: dict) -> bool:
    outcome = classify_outcome(delivery)
    return outcome not in ("wide", "noball")

def parse_match(filepath: Path):
    with open(filepath) as f:
        data = json.load(f)

    info = data.get("info", {})
    innings = data.get("innings", [])

    if info.get("match_type") != "T20" or len(innings) != 2:
        return None

    registry = info.get("registry", {}).get("people", {})

    first_innings = innings[0]
    first_team = first_innings.get("team")

    first_runs = 0
    first_wickets = 0
    first_balls = 0
    for over in first_innings.get("overs", []):
        for delivery in over.get("deliveries", []):
            first_runs += delivery.get("runs", {}).get("total", 0)
            first_balls += 1
            if "wickets" in delivery:
                first_wickets += len(delivery["wickets"])

    target = first_runs + 1

    second_innings = innings[1]
    second_team = second_innings.get("team")

    balls = []
    legal_ball_count = 0
    wickets_fallen = 0
    runs_scored = 0

    batting_order = []
    seen_batters = set()

    for over_idx, over in enumerate(second_innings.get("overs", [])):
        over_num = over.get("over", 0) + 1
        for ball_idx, delivery in enumerate(over.get("deliveries", [])):
            batter = delivery.get("batter")
            bowler = delivery.get("bowler")
            non_striker = delivery.get("non_striker")

            if batter and batter not in seen_batters:
                batting_order.append(batter)
                seen_batters.add(batter)
            if non_striker and non_striker not in seen_batters:
                batting_order.append(non_striker)
                seen_batters.add(non_striker)

            outcome = classify_outcome(delivery)
            runs = delivery.get("runs", {})
            batter_runs = runs.get("batter", 0)
            extras = runs.get("extras", 0)
            total = runs.get("total", 0)

            wicket = "wickets" in delivery
            wicket_kind = None
            player_out = None
            fielders = []
            if wicket:
                wickets_fallen += 1
                w = delivery["wickets"][0]
                wicket_kind = w.get("kind")
                player_out = w.get("player_out")
                fielders = [f.get("name") for f in w.get("fielders", [])]

            runs_scored += total

            is_legal = is_legal_ball(delivery)
            if is_legal:
                legal_ball_count += 1

            ball_rec = {
                "over": over_num,
                "ball": ball_idx + 1,
                "batter": batter,
                "bowler": bowler,
                "non_striker": non_striker,
                "outcome": outcome,
                "batter_runs": batter_runs,
                "extras": extras,
                "total_runs": total,
                "wicket": wicket,
                "wicket_kind": wicket_kind,
                "player_out": player_out,
                "fielders": fielders,
            }
            balls.append(ball_rec)

    outcome_info = info.get("outcome", {})
    winner = outcome_info.get("winner")
    by = outcome_info.get("by", {})
    margin_wickets = by.get("wickets")
    margin_runs = by.get("runs")

    if margin_wickets is not None:
        result = f"{second_team} won by {margin_wickets} wickets"
        balls_remaining = 120 - legal_ball_count
    elif margin_runs is not None:
        result = f"{first_team} won by {margin_runs} runs"
        balls_remaining = None
    else:
        result = "Unknown"
        balls_remaining = None

    bowling_order = {}
    for over_idx, over in enumerate(second_innings.get("overs", [])):
        over_num = over.get("over", 0) + 1
        if over.get("deliveries"):
            bowler = over["deliveries"][0].get("bowler")
            if bowler:
                bowling_order[over_num] = bowler

    second_players = set()
    for ball in balls:
        if ball["batter"]:
            second_players.add(ball["batter"])
        if ball["bowler"]:
            second_players.add(ball["bowler"])
        if ball["non_striker"]:
            second_players.add(ball["non_striker"])

    player_ids = {name: registry.get(name) for name in second_players}

    return {
        "match_id": filepath.stem,
        "file": filepath.name,
        "season": info.get("season"),
        "date": info.get("dates", [None])[0],
        "venue": info.get("venue"),
        "team1": first_team,
        "team2": second_team,
        "first_runs": first_runs,
        "first_wickets": first_wickets,
        "target": target,
        "second_runs": runs_scored,
        "second_wickets": wickets_fallen,
        "second_balls_legal": legal_ball_count,
        "winner": winner,
        "margin_wickets": margin_wickets,
        "margin_runs": margin_runs,
        "result": result,
        "balls_remaining": balls_remaining,
        "toss": info.get("toss", {}),
        "player_ids": player_ids,
        "batting_order": batting_order,
        "bowling_order": bowling_order,
        "balls": balls,
    }

def main():
    # Load index to know which matches to generate
    index_path = MATCHES_DIR / "index.json"
    with open(index_path) as f:
        match_index = json.load(f)

    # Filter for calibration matches: not curated, has enough legal balls
    calibration_matches = [
        m for m in match_index
        if m["match_id"] not in CURATED_IDS and m["second_balls_legal"] > 30
    ]
    print(f"Found {len(calibration_matches)} matches for calibration")

    # Generate match files
    generated = 0
    for m in calibration_matches:
        match_file = MATCHES_DIR / f"{m['match_id']}.json"
        if match_file.exists():
            continue

        raw_file = RAW_DIR / f"{m['match_id']}.json"
        if not raw_file.exists():
            print(f"  Raw file missing: {m['match_id']}")
            continue

        parsed = parse_match(raw_file)
        if parsed and len(parsed["balls"]) > 0:
            # Save
            output = {
                "match_id": parsed["match_id"],
                "season": parsed["season"],
                "date": parsed["date"],
                "venue": parsed["venue"],
                "team1": parsed["team1"],
                "team2": parsed["team2"],
                "first_runs": parsed["first_runs"],
                "first_wickets": parsed["first_wickets"],
                "target": parsed["target"],
                "winner": parsed["winner"],
                "result": parsed["result"],
                "toss": parsed["toss"],
                "player_ids": parsed["player_ids"],
                "batting_order": parsed["batting_order"],
                "bowling_order": parsed["bowling_order"],
                "balls": parsed["balls"],
            }
            with open(match_file, "w") as f:
                json.dump(output, f)
            generated += 1
            if generated % 50 == 0:
                print(f"  Generated {generated}...")

    print(f"Generated {generated} match files")

if __name__ == "__main__":
    main()