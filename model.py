"""Offline internship demo. Python 3, standard library only."""
import json
import sqlite3
from pathlib import Path
from collections import defaultdict

titles = json.loads(Path(__file__).with_name("catalog.json").read_text(encoding="utf8"))


def features(movie):
    return [*movie["genres"], *movie["moods"], movie["language"], movie["director"], movie["type"]]


def train(ratings):
    """Coordinate descent for ridge regression on centered star ratings."""
    errors = {i: stars - 3 for i, stars in ratings.items()}
    columns = defaultdict(list)
    for i in ratings:
        for feature in set(features(titles[i])):
            columns[feature].append(i)
    weights = defaultdict(float)
    for _ in range(100):
        largest = 0
        for feature, indices in columns.items():
            delta = (sum(errors[i] for i in indices) - weights[feature]) / (1 + len(indices))
            weights[feature] += delta
            largest = max(largest, abs(delta))
            for i in indices:
                errors[i] -= delta
        if largest < 1e-6:
            break
    return dict(weights)


def rank(ratings):
    weights = train(ratings)
    def score(i):
        return sum(weights.get(f, 0) for f in features(titles[i])), titles[i]["rating"]
    return sorted((i for i in range(len(titles)) if i not in ratings), key=score, reverse=True), weights


