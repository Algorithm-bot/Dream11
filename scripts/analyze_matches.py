#!/usr/bin/env python3
"""
Analyze Cricsheet IPL matches to find second-innings chases and identify dramatic ones.
"""
import json
import os
from pathlib import Path

RAW_DIR = Path("C:/Dream11/data/raw")
OUTPUT_DIR = Path("C:/Dream11/data/analysis")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def analyze_match(filepath):
    with open(filepath) as f:
        data = json.load(f)

    info = data.get("info", {})
    innings = data.get("innings", [])

    # Only T20 matches
    if info.get("match_type") != "T20":
        return None

    # Need exactly 2 innings
    if len(innings) != 2:
        return None

    # First innings team and runs
    first_innings = innings[0]
    second_innings = innings[1]

    first_team = first_innings.get("team")
    second_team = second_innings.get("team")

    # Calculate first innings total
    first_runs = 0
    first_wickets = 0
    first_balls = 0
    for over in first_innings.get("overs", []):
        for delivery in over.get("deliveries", []):
            first_runs += delivery.get("runs", {}).get("total", 0)
            first_balls += 1
            if "wickets" in delivery:
                first_wickets += len(delivery["wickets"])

    # Calculate second innings total
    second_runs = 0
    second_wickets = 0
    second_balls = 0
    for over in second_innings.get("overs", []):
        for delivery in over.get("deliveries", []):
            second_runs += delivery.get("runs", {}).get("total", 0)
            second_balls += 1
            if "wickets" in delivery:
                second_wickets += len(delivery["wickets"])

    # Determine if it's a chase (second innings team batting)
    # Target is first_runs + 1
    target = first_runs + 1

    # Check outcome
    outcome = info.get("outcome", {})
    winner = outcome.get("winner")
    by = outcome.get("by", {})

    # It's a chase if second innings team won by wickets, or lost (all out / overs)
    is_chase = True  # In T20, second innings is always a chase

    # Calculate margin
    if "wickets" in by:
        margin_wickets = by["wickets"]
        margin_runs = None
        result = f"{second_team} won by {margin_wickets} wickets"
    elif "runs" in by:
        margin_runs = by["runs"]
        margin_wickets = None
        result = f"{first_team} won by {margin_runs} runs"
    else:
        margin_wickets = None
        margin_runs = None
        result = "Unknown"

    # Balls remaining if won
    balls_remaining = None
    if margin_wickets is not None:
        balls_remaining = 120 - second_balls

    # Determine if last-over finish
    last_over = second_balls >= 114  # 19 overs = 114 balls

    return {
        "file": filepath.name,
        "match_id": filepath.stem,
        "season": info.get("season"),
        "date": info.get("dates", [None])[0],
        "venue": info.get("venue"),
        "team1": info.get("teams", [None, None])[0],
        "team2": info.get("teams", [None, None])[1],
        "first_team": first_team,
        "second_team": second_team,
        "first_runs": first_runs,
        "first_wickets": first_wickets,
        "target": target,
        "second_runs": second_runs,
        "second_wickets": second_wickets,
        "second_balls": second_balls,
        "winner": winner,
        "margin_wickets": margin_wickets,
        "margin_runs": margin_runs,
        "result": result,
        "balls_remaining": balls_remaining,
        "last_over": last_over,
        "toss": info.get("toss", {}),
    }

def main():
    all_matches = []
    json_files = list(RAW_DIR.glob("*.json"))
    print(f"Found {len(json_files)} JSON files")

    for i, filepath in enumerate(json_files):
        if i % 100 == 0:
            print(f"Processing {i}/{len(json_files)}...")
        result = analyze_match(filepath)
        if result:
            all_matches.append(result)

    print(f"Found {len(all_matches)} T20 matches with 2 innings")

    # All second innings in T20 are chases
    chases = all_matches

    # Sort by dramatic criteria
    # 1. Last over finishes
    # 2. Close margins (≤2 wickets or ≤2 balls)
    # 3. Large targets
    dramatic = []
    for m in chases:
        score = 0
        reasons = []

        if m["last_over"]:
            score += 10
            reasons.append("last over finish")

        if m["margin_wickets"] is not None and m["margin_wickets"] <= 2:
            score += 10
            reasons.append(f"won by {m['margin_wickets']} wickets")

        if m["balls_remaining"] is not None and m["balls_remaining"] <= 2:
            score += 10
            reasons.append(f"won with {m['balls_remaining']} balls left")

        if m["target"] >= 200:
            score += 5
            reasons.append(f"large target {m['target']}")

        if m["target"] >= 220:
            score += 5
            reasons.append(f"very large target {m['target']}")

        if m["margin_runs"] is not None and m["margin_runs"] <= 10:
            score += 3
            reasons.append(f"lost by only {m['margin_runs']} runs")

        dramatic.append((score, m, "; ".join(reasons)))

    dramatic.sort(key=lambda x: x[0], reverse=True)

    print("\n=== TOP DRAMATIC CHASES ===")
    for i, (score, m, reasons) in enumerate(dramatic[:30]):
        print(f"{i+1}. [{score}] {m['date']} {m['team1']} vs {m['team2']} - {m['result']} (target {m['target']}, {reasons})")

    # Save full analysis
    output_file = OUTPUT_DIR / "match_analysis.json"
    with open(output_file, "w") as f:
        json.dump({
            "total_matches": len(all_matches),
            "dramatic_chases": [
                {"score": s, "match": m, "reasons": r} for s, m, r in dramatic[:50]
            ]
        }, f, indent=2)

    print(f"\nSaved analysis to {output_file}")

if __name__ == "__main__":
    main()