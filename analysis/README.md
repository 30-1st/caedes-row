# Analysis

Python analysis and the predictor for the Caedes Row simulator (D-13, D-16), created by Kymarli Fisher.

1. Install once: `pip install -r analysis/requirements.txt`
2. Run the simulator: `npm run sim -- 10000 1`
3. Analyze the run: `python analysis/analyze.py sim/out/run-10000-seed1.jsonl`

It prints the D-73 pass-line numbers with 95% ranges, breakdowns by weapon and lineage matchup, and a predictor of the hunter's round-win chance by round length and weapon. Results go into the eval journal (`docs/eval-journal`).
