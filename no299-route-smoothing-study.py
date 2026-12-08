import math
import statistics
import json

BASE = [(148, 330), (350, 380), (480, 390), (600, 320)]
SAMPLES = 41

def sample_polyline(points, count):
    lengths = [math.dist(a, b) for a, b in zip(points, points[1:])]
    total = sum(lengths)
    out = []
    for k in range(count):
        remaining = total * k / (count - 1)
        for i, length in enumerate(lengths):
            if remaining <= length or i == len(lengths) - 1:
                t = max(0, min(1, remaining / length))
                a, b = points[i], points[i + 1]
                out.append((a[0] + (b[0] - a[0]) * t,
                            a[1] + (b[1] - a[1]) * t))
                break
            remaining -= length
    return out

def point_segment_distance(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    if dx == dy == 0:
        return math.dist(p, a)
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) /
                         (dx * dx + dy * dy)))
    return math.dist(p, (a[0] + t * dx, a[1] + t * dy))

def rdp(points, epsilon):
    if len(points) <= 2:
        return points[:]
    distances = [point_segment_distance(p, points[0], points[-1])
                 for p in points[1:-1]]
    index = max(range(len(distances)), key=distances.__getitem__)
    if distances[index] <= epsilon:
        return [points[0], points[-1]]
    split = index + 1
    return (rdp(points[:split + 1], epsilon)[:-1] +
            rdp(points[split:], epsilon))

def distance_to_intended_path(p):
    return min(point_segment_distance(p, a, b)
               for a, b in zip(BASE, BASE[1:]))

def run():
    base_samples = sample_polyline(BASE, SAMPLES)
    summary = []
    for amplitude_x, amplitude_y in [(0.6, 1.2), (1.8, 3.2)]:
        for epsilon in [2.5, 3, 4]:
            counts, deviations = [], []
            for seed in range(30):
                noisy = [
                    (p[0] + amplitude_x * math.sin(i * (0.73 + seed * 0.013) + seed * 0.21),
                     p[1] + amplitude_y * math.sin(i * (1.07 + seed * 0.009) + seed * 0.37))
                    for i, p in enumerate(base_samples)
                ]
                reduced = rdp(noisy, epsilon)
                counts.append(len(reduced))
                deviations.append(max(distance_to_intended_path(p) for p in reduced))
            summary.append({
                "noiseAmplitude": [amplitude_x, amplitude_y],
                "epsilonPx": epsilon,
                "averagePointCount": round(statistics.mean(counts), 1),
                "minPointCount": min(counts),
                "maxPointCount": max(counts),
                "worstDeviationFromIntendedPolylinePx": round(max(deviations), 2),
            })

    zigzag = [(0, 0), (60, 0), (60, 60), (120, 60), (120, 0)]
    zig_samples = []
    for a, b in zip(zigzag, zigzag[1:]):
        for k in range(5):
            t = k / 5
            zig_samples.append((a[0] + (b[0] - a[0]) * t,
                                a[1] + (b[1] - a[1]) * t))
    zig_samples.append(zigzag[-1])
    summary.append({
        "test": "two intentional 90-degree turns",
        "retainedPointCountByEpsilon": {
            str(e): len(rdp(zig_samples, e)) for e in [2.5, 3, 4, 6, 8]
        },
    })
    print(json.dumps(summary, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    run()
