"""Caedes Row simulation analysis. Created by Kymarli Fisher.

Reads a simulator run (sim/out/*.jsonl) and reports, for the eval journal (D-13, D-16):
  1. The D-73 pass-line numbers with 95% bootstrap ranges, so a result on the edge reads as noise or not.
  2. Breakdowns the TypeScript report does not give: by weapon and by lineage matchup.
  3. A predictor: a logistic model of the hunter's chance to win a round from its length and weapon.
     It is used to predict how a timer or weapon change would move round wins before running it.

Usage: python analysis/analyze.py sim/out/run-10000-seed2.jsonl
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression

WEAPON = {
    "headsman": "close",
    "enforcer": "close",
    "chainbearer": "mid",
    "hookhand": "mid",
    "netcaster": "mid",
    "plaguebringer": "long",
}
LINEAGES = ["villain", "executioner", "vigilante", "heretic"]


def load(path: str | Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """One row per ritual and one row per round."""
    rituals, rounds = [], []
    with open(path, encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            r = json.loads(line)
            first = r["rounds"][0]["winner"]
            rituals.append(
                {
                    "seed": r["seed"],
                    "hunter_won": r["winner"] == "hunter",
                    "hunter_bot": r["hunterBot"],
                    "hunted_bot": r["huntedBot"],
                    "hunter_lineage": r["hunter"]["lineage"],
                    "hunted_lineage": r["hunted"]["lineage"],
                    "weapon": WEAPON[r["hunter"]["classId"]],
                    "rounds": len(r["rounds"]),
                    "comeback": first != r["winner"],
                }
            )
            for rd in r["rounds"]:
                rounds.append(
                    {
                        "seed": r["seed"],
                        "round": rd["round"],
                        "length_s": rd["lengthS"],
                        "hunter_won": rd["winner"] == "hunter",
                        "weapon": WEAPON[r["hunter"]["classId"]],
                        "hunted_lineage": r["hunted"]["lineage"],
                        "windows": rd["stats"]["windows"],
                        "hits": rd["stats"]["hits"],
                    }
                )
    return pd.DataFrame(rituals), pd.DataFrame(rounds)


def lineage_win_rates(rit: pd.DataFrame) -> dict[str, float]:
    out = {}
    for lin in LINEAGES:
        as_hunter = rit[rit.hunter_lineage == lin]
        as_hunted = rit[rit.hunted_lineage == lin]
        won = as_hunter.hunter_won.sum() + (~as_hunted.hunter_won).sum()
        played = len(as_hunter) + len(as_hunted)
        out[lin] = 100 * won / played if played else float("nan")
    return out


def pass_line_numbers(rit: pd.DataFrame) -> dict[str, float]:
    lw = lineage_win_rates(rit)
    return {
        "hunter ritual win %": 100 * rit.hunter_won.mean(),
        "worst lineage drift (points)": max(abs(v - 50) for v in lw.values()),
        "round-1 loser comeback %": 100 * rit.comeback.mean(),
    }


def bootstrap(rit: pd.DataFrame, n: int = 400, seed: int = 0) -> pd.DataFrame:
    """95% ranges for the pass-line numbers, resampling whole rituals."""
    rng = np.random.default_rng(seed)
    samples = []
    for _ in range(n):
        idx = rng.integers(0, len(rit), len(rit))
        samples.append(pass_line_numbers(rit.iloc[idx]))
    df = pd.DataFrame(samples)
    point = pass_line_numbers(rit)
    return pd.DataFrame(
        {
            "value": point,
            "low (2.5%)": df.quantile(0.025),
            "high (97.5%)": df.quantile(0.975),
        }
    ).round(2)


def predictor(rnd: pd.DataFrame) -> LogisticRegression:
    """P(hunter wins a round) from round length and weapon."""
    x = pd.get_dummies(rnd[["length_s", "weapon"]], columns=["weapon"], dtype=float)
    model = LogisticRegression(max_iter=1000)
    model.fit(x, rnd.hunter_won)
    model.feature_names_ = list(x.columns)  # type: ignore[attr-defined]
    return model


def predict_round_win(model: LogisticRegression, length_s: float, weapon: str) -> float:
    names = model.feature_names_  # type: ignore[attr-defined]
    row = pd.DataFrame([[0.0] * len(names)], columns=names)
    row.loc[0, "length_s"] = length_s
    col = f"weapon_{weapon}"
    if col in names:
        row.loc[0, col] = 1.0
    return float(model.predict_proba(row)[0, 1])


def report(path: str | Path) -> str:
    rit, rnd = load(path)
    lines = [f"# Analysis of {Path(path).name}", "", f"{len(rit)} rituals, {len(rnd)} rounds.", ""]

    lines += ["## Pass-line numbers with 95% ranges", "", bootstrap(rit).to_markdown(), ""]

    by_weapon = rnd.groupby("weapon").agg(
        rounds=("hunter_won", "size"),
        hunter_round_win_pct=("hunter_won", lambda s: round(100 * s.mean(), 1)),
        windows_per_round=("windows", lambda s: round(s.mean(), 2)),
    )
    lines += ["## By hunter weapon", "", by_weapon.to_markdown(), ""]

    matchups = (
        rit.groupby(["hunter_lineage", "hunted_lineage"])
        .agg(rituals=("hunter_won", "size"), hunter_win_pct=("hunter_won", lambda s: round(100 * s.mean(), 1)))
        .reset_index()
    )
    lines += ["## By lineage matchup", "", matchups.to_markdown(index=False), ""]

    model = predictor(rnd)
    grid = pd.DataFrame(
        {
            w: [round(100 * predict_round_win(model, t, w), 1) for t in (30, 45, 60, 75, 90)]
            for w in ("close", "mid", "long")
        },
        index=[f"{t} s" for t in (30, 45, 60, 75, 90)],
    )
    lines += [
        "## Predictor: hunter's chance to win a round (%)",
        "",
        "Logistic model on round length and weapon. Use it to predict a timer or weapon change before running it.",
        "",
        grid.to_markdown(),
        "",
    ]
    return "\n".join(lines)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python analysis/analyze.py sim/out/<run>.jsonl")
    print(report(sys.argv[1]))
