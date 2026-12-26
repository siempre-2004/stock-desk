"""Forward-only checks for two fixed closing-price hypotheses.

Input rows are independently reconciled, unadjusted equity bars in fen. Store
the original levels, timestamps and observed closes, not rounded percentages.
Older editions of the bounded ledger remain in the feed's Git history.
"""
from datetime import time, timedelta
import logging

import equities
from indices import CN

LIMIT = 240
HORIZONS = (1, 5, 20)


def _window(now):
    """Previous weekday is eligible over weekends and before 09:15 only.

    Never extend the window on a guessed exchange holiday, a missing batch or
    a trading halt. During market hours we can still settle past observations.
    """
    today = now.date()
    cutoff = today if now.time() >= time(15, 10) else today - timedelta(days=1)
    while cutoff.weekday() >= 5:
        cutoff -= timedelta(days=1)
    intraday = today.weekday() < 5 and time(9, 15) <= now.time() < time(15, 10)
    return cutoff.isoformat(), not intraday


def _start(code, rows, now):
    previous = [row[4] for row in rows[-21:-1]]
    day, base = rows[-1][0], rows[-1][4]
    if base > max(previous):
        rule, direction, level = 'high20', 'up', max(previous)
    elif base < min(previous):
        rule, direction, level = 'low20', 'down', min(previous)
    else:
        return None
    return dict(code=code, date=day, created=now.isoformat(timespec='minutes'),
                rule=rule, direction=direction, base=base, level=level,
                results={}, hit=None)


def _observe(trial, prices):
    """Only append new observations. Never infer dates or revise a known close."""
    results = trial['results'].copy()
    if '20' in results or not prices:
        return trial
    start = next((i for i, row in enumerate(prices) if row[0] == trial['date']), None)
    if start is None or prices[start][4] != trial['base']:
        return trial
    hit = trial['hit']
    for step in HORIZONS:
        if start + step >= len(prices):
            break
        row = prices[start + step]
        result = {'date': row[0], 'close': row[4]}
        key = str(step)
        if key in results:
            if results[key] != result:
                # A changed calendar or revised observation invalidates alignment.
                return trial
            continue
        results[key] = result
        if step == 5:
            delta = row[4] - trial['base']
            hit = delta > 0 if trial['direction'] == 'up' else delta < 0
    return dict(trial, results=results, hit=hit)


def refresh(old, series, now):
    """Only the current snapshot can originate a trial. No historical replay."""
    now = now.astimezone(CN)
    cutoff, can_start = _window(now)
    verified = {}
    for code in equities.CORE:
        if code not in series:
            continue
        try:
            equities._check(series[code], cutoff)
            verified[code] = series[code]
        except (ValueError, TypeError, IndexError, KeyError):
            logging.warning('Skipping invalid series for trial %s', code)
    saved = [_observe(t, verified.get(t['code'])) for t in old]
    fresh = []
    if can_start:
        for code, rows in verified.items():
            if rows[-1][0] != cutoff:
                continue
            # The first five bars are the scored interval. Do not start another
            # overlapping hypothesis on the same symbol, even in the other direction.
            if any(t['code'] == code and (t['date'] >= cutoff or t['hit'] is None)
                   for t in saved):
                continue
            trial = _start(code, rows, now)
            if trial:
                fresh.append(trial)
    return (fresh + saved)[:LIMIT]
