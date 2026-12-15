#!/usr/bin/env python3
"""iOS launch smoke on the EAS macOS worker: the gate a build must pass before App Review.

Runs only when IOS_SCENE_SMOKE=1 (the *LaunchSmoke profiles in eas.json, simulator builds,
no signing). It installs the Release .app that EAS just built on the newest iOS runtime, on
the two device families App Review uses (iPhone and iPad), cold-starts it twice on each and
fails the build if the process is gone after 20 seconds. It always writes scene-smoke/:
result.json, the app's log, crash reports and screenshots, and prints the JS error lines
into the build log, so a crash is diagnosed from evidence instead of guessed.
"""
import os
import sys

if os.environ.get('IOS_SCENE_SMOKE') != '1':
    print('iOS launch smoke not requested; normal build unchanged')
    sys.exit(0)

import datetime
import json
import platform
import plistlib
import re
import subprocess
import time
from pathlib import Path

from ios_scene_devices import select_scene_targets

assert sys.platform == 'darwin', 'The launch smoke needs the EAS macOS worker'
ROOT = Path.cwd()
OUT = ROOT / 'scene-smoke'
OUT.mkdir(exist_ok=True)
BUNDLE = os.environ['IOS_SCENE_SMOKE_BUNDLE']
ALIVE_SECONDS = 20
# What React Native, expo-updates and UIKit print when startup dies.
FATAL = re.compile(r'Unhandled JS Exception|RCTFatal|Invariant Violation|TypeError|ReferenceError|'
                   r'SyntaxError|Terminating app|uncaught exception|ErrorRecovery|could not be found|'
                   r'NSInvalidArgumentException|EXC_|abort\(\)', re.I)
# The subset that means startup died even though the process may linger: any of these fails the launch.
DEAD = re.compile(r'Unhandled JS Exception|RCTFatal|Invariant Violation|Terminating app|uncaught exception|'
                  r'NSInvalidArgumentException|WebContentProcessDidTerminate|EXC_', re.I)
# A blank screen is judged on pixels, not file size: a white page with a status bar is still 80-130 KB
# (2026-11-20: a blank launch passed the old size check). The screenshot is shrunk to 24x52 with sips and
# must show real content: more than 4% of the pixels below the status bar differ from the background.
# ponytail: a very sparse real screen (one small logo) can trip it; lower MIN_CONTENT if that ever happens.
MIN_CONTENT = 0.04
# The UI is a remote page (Capacitor server.url): after ALIVE_SECONDS it may still be loading on a slow
# network, so look again every POLL_SECONDS for up to LOAD_SECONDS before calling the launch blank.
LOAD_SECONDS, POLL_SECONDS = int(os.environ.get('IOS_SMOKE_LOAD_SECONDS', '90')), 5
RESULT = {'bundle': BUNDLE, 'sourceCommit': os.environ.get('EAS_BUILD_GIT_COMMIT_HASH'),
          'passed': False, 'devices': []}
owned = []


def run(args, timeout=120):
    p = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    if p.returncode:
        raise RuntimeError(f'{args[:4]}: {(p.stdout + p.stderr)[-4000:]}')
    return p.stdout


def save():
    (OUT / 'result.json').write_text(json.dumps(RESULT, indent=2))


def find_app():
    # Only this checkout's own build output: a global DerivedData search can pick up an older build.
    roots = [ROOT / 'ios', ROOT / 'build']
    found = {}
    for root in roots:
        for directory, dirs, files in os.walk(root):
            dirs[:] = [d for d in dirs if d not in ('Pods', 'node_modules', '.git')]
            if directory.endswith('.app') and 'Info.plist' in files:
                info = plistlib.loads((Path(directory) / 'Info.plist').read_bytes())
                if (info.get('CFBundleIdentifier') == BUNDLE
                        and 'iPhoneSimulator' in info.get('CFBundleSupportedPlatforms', [])):
                    found[directory] = info
                dirs[:] = []
    assert found, f'No simulator .app for {BUNDLE}; this is not a pass'
    path = max(found, key=lambda p: Path(p).stat().st_mtime)
    return Path(path), found[path]


def content_fraction(png):
    """Share of pixels (status bar rows skipped) that differ from the most common colour, 0..1."""
    if not png.exists():
        return 0.0
    small = png.with_suffix('.small.bmp')
    subprocess.run(['sips', '-z', '52', '24', '-s', 'format', 'bmp', str(png), '--out', str(small)],
                   capture_output=True)
    data = small.read_bytes() if small.exists() else b''
    small.unlink(missing_ok=True)
    if len(data) < 54:
        return 0.0
    offset, width, signed_height, bpp = (int.from_bytes(data[10:14], 'little'), int.from_bytes(data[18:22], 'little'),
                                         int.from_bytes(data[22:26], 'little', signed=True),
                                         int.from_bytes(data[28:30], 'little') // 8)
    height = abs(signed_height)
    stride = (width * bpp + 3) // 4 * 4
    rows = [data[offset + y * stride: offset + y * stride + width * bpp] for y in range(height)]
    if signed_height > 0:  # positive height = scanlines stored bottom-up; put the status bar first
        rows.reverse()
    pixels = [row[x * bpp: x * bpp + 3] for row in rows[height // 16:] for x in range(width)]
    if not pixels:
        return 0.0
    background = max(set(pixels), key=pixels.count)
    return sum(1 for pixel in pixels if sum(abs(a - b) for a, b in zip(pixel, background)) > 24) / len(pixels)


def crash_reports(since, tag):
    """Copy crash reports this run produced; return their names."""
    names = []
    for folder in (Path.home() / 'Library/Logs/DiagnosticReports',):
        for report in folder.glob('*.ips') if folder.exists() else []:
            if report.stat().st_mtime >= since and BUNDLE in report.read_text(errors='ignore')[:3000]:
                target = OUT / f'{tag}-{report.name}'
                target.write_bytes(report.read_bytes())
                names.append(target.name)
    return names


try:
    app, info = find_app()
    RESULT.update({'app': str(app), 'version': info.get('CFBundleShortVersionString'),
                   'build': info.get('CFBundleVersion'), 'sdk': info.get('DTSDKName')})
    executable = info['CFBundleExecutable']
    runtimes = json.loads(run(['xcrun', 'simctl', 'list', 'runtimes', '--json']))['runtimes']
    # IOS_SMOKE_RUNTIME picks an older runtime for a quick local diagnosis; release-gate only
    # accepts a pass from iOS 27 or newer, the OS App Review uses.
    runtime, targets = select_scene_targets(runtimes, platform.machine(),
                                            os.environ.get('IOS_SMOKE_RUNTIME', '27.'))
    RESULT['runtime'] = runtime.get('version')
    for i, target in enumerate(targets):
        record = {'device': target['name'], 'launches': []}
        RESULT['devices'].append(record)
        device = run(['xcrun', 'simctl', 'create', f'LaunchSmoke-{i}', target['identifier'],
                      runtime['identifier']]).strip()
        owned.append(device)
        run(['xcrun', 'simctl', 'boot', device])
        run(['xcrun', 'simctl', 'bootstatus', device, '-b'], timeout=300)
        run(['xcrun', 'simctl', 'install', device, str(app)])
        for n in range(2):
            tag = f'{i}-{target["name"].replace(" ", "_")}-launch{n}'
            log_path = OUT / f'{tag}.log'
            subprocess.run(['xcrun', 'simctl', 'terminate', device, BUNDLE], capture_output=True)
            started = time.time()
            with log_path.open('w') as log:
                stream = subprocess.Popen(
                    ['xcrun', 'simctl', 'spawn', device, 'log', 'stream', '--style', 'compact',
                     '--level', 'debug', '--predicate', f'process == "{executable}"'],
                    stdout=log, stderr=subprocess.STDOUT)
                time.sleep(2)
                launch = subprocess.run(['xcrun', 'simctl', 'launch', device, BUNDLE],
                                        capture_output=True, text=True)
                time.sleep(ALIVE_SECONDS)
                jobs = run(['xcrun', 'simctl', 'spawn', device, 'launchctl', 'list'])
                alive = any(BUNDLE in line and line.split()[0].isdigit() for line in jobs.splitlines())
                shot = OUT / f'{tag}.png'
                waited = 0
                while True:
                    subprocess.run(['xcrun', 'simctl', 'io', device, 'screenshot', str(shot)],
                                   capture_output=True)
                    content = content_fraction(shot)
                    if content >= MIN_CONTENT or waited >= LOAD_SECONDS:
                        break
                    time.sleep(POLL_SECONDS)
                    waited += POLL_SECONDS
                jobs = run(['xcrun', 'simctl', 'spawn', device, 'launchctl', 'list'])  # still running after the wait?
                alive = alive and any(BUNDLE in line and line.split()[0].isdigit() for line in jobs.splitlines())
                stream.terminate()
            log_lines = log_path.read_text(errors='ignore').splitlines()
            fatal = [line for line in log_lines if FATAL.search(line) or DEAD.search(line)]
            reports = crash_reports(started, tag)
            blank = content < MIN_CONTENT
            alive = alive and not blank and not any(DEAD.search(line) for line in log_lines) and not reports
            record['launches'].append({'alive': alive, 'blankScreen': blank, 'content': round(content, 3),
                                       'extraWaitSeconds': waited, 'launch': (launch.stdout + launch.stderr).strip(),
                                       'fatalLines': fatal[:40], 'crashReports': reports,
                                       'screenshot': shot.name})
            save()
            print(json.dumps({'launchSmoke': tag, 'alive': alive, 'crashReports': reports}), flush=True)
            for line in fatal[:40]:
                print('  JS/NATIVE:', line[:400], flush=True)
        subprocess.run(['xcrun', 'simctl', 'shutdown', device], capture_output=True)
    RESULT['passed'] = all(l['alive'] for d in RESULT['devices'] for l in d['launches'])
    if not RESULT['passed']:
        raise SystemExit('LAUNCH SMOKE FAILED: the app does not stay open. Do not submit this commit.')
    print('LAUNCH SMOKE PASSED on ' + ', '.join(d['device'] for d in RESULT['devices']), flush=True)
except BaseException as error:
    RESULT['error'] = str(error)
    raise
finally:
    for device in owned:
        subprocess.run(['xcrun', 'simctl', 'shutdown', device], capture_output=True)
        subprocess.run(['xcrun', 'simctl', 'delete', device], capture_output=True)
    RESULT['finishedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    save()
