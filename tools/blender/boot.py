"""Runs another script inside Blender with its output captured to a log file.
The Microsoft Store build of Blender can only be started through its launcher, which detaches and
drops the console, so run.ps1 starts this, then waits for <logdir>/done.flag and prints <logdir>/log.txt.

  blender-launcher --background --factory-startup --python boot.py -- <logdir> <script.py> [args...]
"""
import sys, os, runpy, traceback

args = sys.argv[sys.argv.index('--') + 1:]
logdir, script, rest = args[0], args[1], args[2:]
os.makedirs(logdir, exist_ok=True)
flag = os.path.join(logdir, 'done.flag')
log = open(os.path.join(logdir, 'log.txt'), 'w', buffering=1, encoding='utf-8')


class Tee:
    def write(self, s):
        log.write(s)

    def flush(self):
        log.flush()


sys.stdout = sys.stderr = Tee()
status = 'ok'
try:
    sys.argv = [script] + rest
    sys.path.insert(0, os.path.dirname(os.path.abspath(script)))
    runpy.run_path(script, run_name='__main__')
except SystemExit as e:
    status = 'exit %s' % e.code
except BaseException:
    traceback.print_exc()
    status = 'error'
log.flush()
with open(flag, 'w') as f:
    f.write(status)
