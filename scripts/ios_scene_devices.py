"""Select supported runtime/device PAIRS, never just globally installed types."""

def select_scene_targets(runtimes, architecture, prefix='27.'):
    choices = [r for r in runtimes if r.get('isAvailable')
               and str(r.get('version', '')).startswith(prefix)
               and architecture in r.get('supportedArchitectures', [])]
    for runtime in sorted(choices, key=lambda r: tuple(map(int, r['version'].split('.'))), reverse=True):
        supported = runtime.get('supportedDeviceTypes', [])
        pairs = []
        for family, preferred in [('iPhone', 'iPhone 17 Pro Max'), ('iPad', 'iPad Air 11-inch (M3)')]:
            candidates = [t for t in supported if t.get('productFamily') == family]
            if not candidates:
                break
            chosen = next((t for t in candidates if t['name'] == preferred), candidates[0])
            pairs.append({**chosen, 'requestedReviewModel': preferred,
                          'matchesReviewModel': chosen['name'] == preferred})
        if len(pairs) == 2:
            return runtime, pairs
    raise RuntimeError('No available iOS27 runtime supports this host architecture AND both phone/tablet; no older-OS substitute')
