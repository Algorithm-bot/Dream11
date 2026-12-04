#!/usr/bin/env python3
"""
Cricsheet IPL Data Preparation for What-If Machine.

Outputs to public/data/:
1. league.json — league-wide outcome rates by phase and wickets-in-hand bucket
2. players.json — player ids, names, per-season counts by phase (bat/bowl)
3. matches/index.json — all IPL chases metadata
4. matches/<id>.json — curated matches full ball-by-ball data
"""
import json
import os
from pathlib import Path
from collections import defaultdict, Counter
from dataclasses import dataclass, asdict
from typing import Dict, List, Optional, Tuple
import sys

# ─── Config ──────────────────────────────────────────────────────────────
RAW_DIR = Path("C:/Dream11/data/raw")
PUBLIC_DIR = Path("C:/Dream11/public/data")
MATCHES_DIR = PUBLIC_DIR / "matches"
NARRATIVES_DIR = PUBLIC_DIR / "narratives"

# Curated match IDs (approved in Phase 0)
CURATED_IDS = {
    "335990",   # 2008-04-24 DC vs RR (RR won by 3 wkts, target 215)
    "392224",   # 2009-05-14 RCB vs CSK (RCB won by 2 wkts, target 130)
    "829791",   # 2015-05-09 KKR vs KXIP (KKR won by 1 wkt, target 184)
    "1136561",  # 2018-04-07 MI vs CSK (CSK won by 1 wkt, target 166)
    "1216527",  # 2020-09-27 KXIP vs RR (RR won by 4 wkts, target 224)
    "1359489",  # 2023-04-10 RCB vs LSG (LSG won by 1 wkt, target 213)
    "1426269",  # 2024-04-16 KKR vs RR (RR won by 2 wkts, target 224)
    "1473441",  # 2025-03-24 LSG vs DC (DC won by 1 wkt, target 210)
}

# Outcome categories
OUTCOME_CATEGORIES = [
    "dot", "1", "2", "3", "4", "6",
    "wicket", "wide", "noball", "bye", "legbye"
]

# Phase boundaries (over numbers, 1-indexed)
PHASES = {
    "powerplay": (1, 6),
    "middle": (7, 15),
    "death": (16, 20),
}

# Wicket buckets (wickets in hand at start of ball)
WICKET_BUCKETS = [
    (10, 9),  # 0-1 wickets down
    (8, 7),   # 2-3 wickets down
    (6, 5),   # 4-5 wickets down
    (4, 3),   # 6-7 wickets down
    (2, 1),   # 8-9 wickets down
    (0, 0),   # all out (shouldn't happen)
]

def get_phase(over: int) -> str:
    """Get phase name for over (1-indexed)."""
    for name, (start, end) in PHASES.items():
        if start <= over <= end:
            return name
    return "unknown"

def get_wicket_bucket(wickets_in_hand: int) -> str:
    """Get wicket bucket label for wickets in hand (0-10)."""
    for high, low in WICKET_BUCKETS:
        if low <= wickets_in_hand <= high:
            return f"{low}-{high}"
    return "0-0"

def classify_outcome(delivery: dict) -> str:
    """Classify a delivery into one outcome category."""
    runs = delivery.get("runs", {})
    batter_runs = runs.get("batter", 0)
    extras = runs.get("extras", 0)
    total = runs.get("total", 0)

    # Check for wicket
    if "wickets" in delivery:
        return "wicket"

    # Check extras types
    if "extras" in delivery:
        extras_detail = delivery["extras"]
        # extras_detail can be a dict or int
        if isinstance(extras_detail, dict):
            if "wides" in extras_detail:
                return "wide"
            if "noballs" in extras_detail:
                return "noball"
            if "byes" in extras_detail:
                return "bye"
            if "legbyes" in extras_detail:
                return "legbye"
        # If it's an int or unknown, fall through to batter runs

    # Regular batter runs
    if batter_runs == 0:
        return "dot"
    return str(batter_runs)

def is_legal_ball(delivery: dict) -> bool:
    """Check if delivery counts as a legal ball (not wide/noball)."""
    outcome = classify_outcome(delivery)
    return outcome not in ("wide", "noball")

# ─── Data Structures ─────────────────────────────────────────────────────
@dataclass
class BallRecord:
    over: int
    ball: int
    batter: str
    bowler: str
    non_striker: str
    outcome: str
    batter_runs: int
    extras: int
    total_runs: int
    wicket: bool
    wicket_kind: Optional[str] = None
    player_out: Optional[str] = None
    fielders: List[str] = None

@dataclass
class PlayerSeasonStats:
    player_id: str
    name: str
    season: int
    phase: str
    role: str  # "bat" or "bowl"
    counts: Dict[str, int]
    balls_faced: int = 0
    balls_bowled: int = 0

# ─── Parsing ─────────────────────────────────────────────────────────────
def parse_match(filepath: Path) -> Optional[dict]:
    """Parse a match file, return structured data or None if invalid."""
    with open(filepath) as f:
        data = json.load(f)

    info = data.get("info", {})
    innings = data.get("innings", [])

    if info.get("match_type") != "T20" or len(innings) != 2:
        return None

    # Registry for player IDs
    registry = info.get("registry", {}).get("people", {})

    # First innings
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

    # Second innings (the chase)
    second_innings = innings[1]
    second_team = second_innings.get("team")

    # Parse second innings balls
    balls = []
    legal_ball_count = 0
    wickets_fallen = 0
    runs_scored = 0

    batting_order = []  # track batting order
    seen_batters = set()

    for over_idx, over in enumerate(second_innings.get("overs", [])):
        over_num = over.get("over", 0) + 1  # 1-indexed
        for ball_idx, delivery in enumerate(over.get("deliveries", [])):
            batter = delivery.get("batter")
            bowler = delivery.get("bowler")
            non_striker = delivery.get("non_striker")

            # Track batting order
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

            ball_rec = BallRecord(
                over=over_num,
                ball=ball_idx + 1,
                batter=batter,
                bowler=bowler,
                non_striker=non_striker,
                outcome=outcome,
                batter_runs=batter_runs,
                extras=extras,
                total_runs=total,
                wicket=wicket,
                wicket_kind=wicket_kind,
                player_out=player_out,
                fielders=fielders,
            )
            balls.append(ball_rec)

    # Outcome
    outcome = info.get("outcome", {})
    winner = outcome.get("winner")
    by = outcome.get("by", {})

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

    # Bowling order by over
    bowling_order = {}
    for over_idx, over in enumerate(second_innings.get("overs", [])):
        over_num = over.get("over", 0) + 1
        if over.get("deliveries"):
            bowler = over["deliveries"][0].get("bowler")
            if bowler:
                bowling_order[over_num] = bowler

    # Player IDs for second innings players
    second_players = set()
    for ball in balls:
        if ball.batter:
            second_players.add(ball.batter)
        if ball.bowler:
            second_players.add(ball.bowler)
        if ball.non_striker:
            second_players.add(ball.non_striker)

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
        "balls": [asdict(b) for b in balls],
    }

# ─── Main Processing ─────────────────────────────────────────────────────
def main():
    print("Creating output directories...")
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    MATCHES_DIR.mkdir(parents=True, exist_ok=True)
    NARRATIVES_DIR.mkdir(parents=True, exist_ok=True)

    # Accumulators
    league_counts = defaultdict(lambda: defaultdict(Counter))  # phase -> wicket_bucket -> outcome -> count

    # player_stats: player_id -> season -> phase -> role -> {"counts": Counter, "balls_faced": int, "balls_bowled": int}
    player_stats = defaultdict(
        lambda: defaultdict(
            lambda: defaultdict(
                lambda: {
                    "bat": {"counts": Counter(), "balls_faced": 0},
                    "bowl": {"counts": Counter(), "balls_bowled": 0},
                }
            )
        )
    )
    player_names = {}  # player_id -> display_name
    match_index = []
    curated_matches = {}

    json_files = list(RAW_DIR.glob("*.json"))
    print(f"Processing {len(json_files)} match files...")

    for i, filepath in enumerate(json_files):
        if i % 100 == 0:
            print(f"  {i}/{len(json_files)}...")

        parsed = parse_match(filepath)
        if not parsed:
            continue

        # Add to match index
        match_index.append({
            "match_id": parsed["match_id"],
            "season": parsed["season"],
            "date": parsed["date"],
            "venue": parsed["venue"],
            "team1": parsed["team1"],
            "team2": parsed["team2"],
            "first_runs": parsed["first_runs"],
            "first_wickets": parsed["first_wickets"],
            "target": parsed["target"],
            "second_runs": parsed["second_runs"],
            "second_wickets": parsed["second_wickets"],
            "second_balls_legal": parsed["second_balls_legal"],
            "winner": parsed["winner"],
            "margin_wickets": parsed["margin_wickets"],
            "margin_runs": parsed["margin_runs"],
            "result": parsed["result"],
            "balls_remaining": parsed["balls_remaining"],
            "is_curated": parsed["match_id"] in CURATED_IDS,
        })

        # If curated, save full match data
        if parsed["match_id"] in CURATED_IDS:
            curated_matches[parsed["match_id"]] = parsed

        # Process balls for league and player stats
        legal_ball_count = 0
        wickets_fallen = 0
        runs_scored = 0

        for ball in parsed["balls"]:
            # Get state BEFORE this ball
            wickets_in_hand = 10 - wickets_fallen
            phase = get_phase(ball["over"])
            wicket_bucket = get_wicket_bucket(wickets_in_hand)
            outcome = ball["outcome"]

            # League counts
            league_counts[phase][wicket_bucket][outcome] += 1

            # Player stats (only for legal balls for batter/bowler)
            is_legal = is_legal_ball(ball)

            # Batter stats
            if ball["batter"]:
                pid = parsed["player_ids"].get(ball["batter"])
                if pid:
                    player_names[pid] = ball["batter"]
                    season = parsed["season"]
                    if is_legal:
                        player_stats[pid][season][phase]["bat"]["counts"][outcome] += 1
                        player_stats[pid][season][phase]["bat"]["balls_faced"] += 1
                    else:
                        # For wides/noballs, count as faced but no batter runs
                        player_stats[pid][season][phase]["bat"]["balls_faced"] += 1

            # Bowler stats
            if ball["bowler"]:
                pid = parsed["player_ids"].get(ball["bowler"])
                if pid:
                    player_names[pid] = ball["bowler"]
                    season = parsed["season"]
                    if is_legal:
                        player_stats[pid][season][phase]["bowl"]["counts"][outcome] += 1
                        player_stats[pid][season][phase]["bowl"]["balls_bowled"] += 1
                    else:
                        # Wides/noballs count as bowled
                        player_stats[pid][season][phase]["bowl"]["balls_bowled"] += 1

            # Update state
            if is_legal:
                legal_ball_count += 1
            if ball["wicket"]:
                wickets_fallen += 1
            runs_scored += ball["total_runs"]

    print(f"Processed {len(match_index)} matches")
    print(f"Curated matches: {len(curated_matches)}")

    # ─── Build league.json ──────────────────────────────────────────────
    print("Building league.json...")
    league_rates = {}
    for phase in ["powerplay", "middle", "death"]:
        league_rates[phase] = {}
        # Use actual buckets found in data, sorted by wickets_in_hand descending
        for bucket in sorted(league_counts[phase].keys(), key=lambda b: -int(b.split("-")[1]) if "-" in b else 0):
            total = sum(league_counts[phase][bucket].values())
            if total > 0:
                rates = {k: v / total for k, v in league_counts[phase][bucket].items()}
                league_rates[phase][bucket] = {
                    "rates": rates,
                    "total_balls": total,
                }

    with open(PUBLIC_DIR / "league.json", "w") as f:
        json.dump(league_rates, f, indent=2)

    # ─── Build players.json ─────────────────────────────────────────────
    print("Building players.json...")
    players_output = {}
    for pid, seasons in player_stats.items():
        player_data = {
            "id": pid,
            "name": player_names.get(pid, "Unknown"),
            "seasons": {},
        }
        for season, phases in seasons.items():
            player_data["seasons"][str(season)] = {}
            for phase, roles in phases.items():
                player_data["seasons"][str(season)][phase] = {}
                for role in ["bat", "bowl"]:
                    role_data = roles[role]
                    player_data["seasons"][str(season)][phase][role] = {
                        "counts": dict(role_data["counts"]),
                        "balls_faced": role_data.get("balls_faced", 0),
                        "balls_bowled": role_data.get("balls_bowled", 0),
                    }
        players_output[pid] = player_data

    with open(PUBLIC_DIR / "players.json", "w") as f:
        json.dump(players_output, f, indent=2)

    # ─── Build matches/index.json ───────────────────────────────────────
    print("Building matches/index.json...")
    with open(MATCHES_DIR / "index.json", "w") as f:
        json.dump(match_index, f, indent=2)

    # ─── Build curated match files ──────────────────────────────────────
    print("Building curated match files...")
    for match_id, match_data in curated_matches.items():
        # Reconstruct full ball-by-ball with all fields
        output = {
            "match_id": match_data["match_id"],
            "season": match_data["season"],
            "date": match_data["date"],
            "venue": match_data["venue"],
            "team1": match_data["team1"],
            "team2": match_data["team2"],
            "first_runs": match_data["first_runs"],
            "first_wickets": match_data["first_wickets"],
            "target": match_data["target"],
            "winner": match_data["winner"],
            "result": match_data["result"],
            "toss": match_data["toss"],
            "player_ids": match_data["player_ids"],
            "batting_order": match_data["batting_order"],
            "bowling_order": match_data["bowling_order"],
            "balls": match_data["balls"],
        }
        with open(MATCHES_DIR / f"{match_id}.json", "w") as f:
            json.dump(output, f, indent=2)

    # ─── Placeholder calibration.json ───────────────────────────────────
    calibration_placeholder = {
        "note": "Run calibration job (Phase 3) to populate this file",
        "reliability_curve": [],
        "brier_score": None,
        "sample_sizes": [],
        "k_used": 60,
        "pressure_adjustment": None,
    }
    with open(PUBLIC_DIR / "calibration.json", "w") as f:
        json.dump(calibration_placeholder, f, indent=2)

    # ─── Placeholder narratives ─────────────────────────────────────────
    for match_id in CURATED_IDS:
        narrative_placeholder = {
            "match_id": match_id,
            "fallback_stories": {
                "commentator": "Fallback narrative - run generate_narratives script (Phase 5)",
                "hinglish": "Fallback narrative - run generate_narratives script (Phase 5)",
                "plain": "Fallback narrative - run generate_narratives script (Phase 5)",
            }
        }
        with open(NARRATIVES_DIR / f"{match_id}.json", "w") as f:
            json.dump(narrative_placeholder, f, indent=2)

    # ─── Report sizes ───────────────────────────────────────────────────
    print("\n=== File Sizes ===")
    for filepath in PUBLIC_DIR.rglob("*.json"):
        size_kb = filepath.stat().st_size / 1024
        rel = filepath.relative_to(PUBLIC_DIR)
        print(f"  {rel}: {size_kb:.1f} KB")

    total_kb = sum(f.stat().st_size for f in PUBLIC_DIR.rglob("*.json")) / 1024
    print(f"  TOTAL: {total_kb:.1f} KB")

    print("\nPhase 1 complete!")

if __name__ == "__main__":
    main()