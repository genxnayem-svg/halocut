# HaloCut — the way in to DaVinci Resolve.
# Resolve has no panel to live in, so HaloCut talks to it through Blackmagic's own scripting API.
# One job per run: a JSON request on stdin, one JSON line on stdout. Nothing is written to a
# project unless the request asks for it.
# © 2026 Imtayz Nayem
import json
import os
import sys

MAC_API = "/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Scripting"
MAC_LIB = "/Applications/DaVinci Resolve/DaVinci Resolve.app/Contents/Libraries/Fusion/fusionscript.so"
WIN_API = os.path.join(os.environ.get("PROGRAMDATA", r"C:\ProgramData"), "Blackmagic Design", "DaVinci Resolve", "Support", "Developer", "Scripting")
WIN_LIB = os.path.join(os.environ.get("PROGRAMFILES", r"C:\Program Files"), "Blackmagic Design", "DaVinci Resolve", "fusionscript.dll")


def out(ok, msg, data=None):
    sys.stdout.write(json.dumps({"ok": bool(ok), "msg": msg, "data": data or {}}) + "\n")
    sys.stdout.flush()
    sys.exit(0)


def connect():
    """The Resolve object, or a plain reason why not."""
    api = os.environ.get("RESOLVE_SCRIPT_API") or (WIN_API if os.name == "nt" else MAC_API)
    lib = os.environ.get("RESOLVE_SCRIPT_LIB") or (WIN_LIB if os.name == "nt" else MAC_LIB)
    if not os.path.isdir(api):
        out(False, "DaVinci Resolve's scripting files aren't on this computer: install Resolve, or open it once")
    if not os.path.exists(lib):
        out(False, "Couldn't find Resolve's scripting library at " + lib)
    os.environ["RESOLVE_SCRIPT_API"] = api
    os.environ["RESOLVE_SCRIPT_LIB"] = lib
    mod = os.path.join(api, "Modules")
    if mod not in sys.path:
        sys.path.append(mod)
    try:
        import DaVinciResolveScript as dvr
    except Exception as e:
        out(False, "Couldn't load Resolve's scripting module: %s" % e)
    try:
        r = dvr.scriptapp("Resolve")
    except Exception as e:
        out(False, "Resolve turned the connection down: %s" % e)
    if not r:
        out(False, "Resolve isn't answering: open DaVinci Resolve, then in Preferences > System > General set "
                   "'External scripting using' to Local")
    return r


def project(r):
    pm = r.GetProjectManager()
    p = pm.GetCurrentProject() if pm else None
    if not p:
        out(False, "No project is open in Resolve")
    return p


def timeline(p):
    t = p.GetCurrentTimeline()
    if not t:
        out(False, "No timeline is open in Resolve")
    return t


def names(o):
    """Every method this build of Resolve offers on an object, so HaloCut can check before it calls."""
    if o is None:
        return []
    return sorted(n for n in dir(o) if not n.startswith("_"))


# ---- the jobs -------------------------------------------------------------------------------

def job_info(r, a):
    pm = r.GetProjectManager()
    p = pm.GetCurrentProject() if pm else None
    t = p.GetCurrentTimeline() if p else None
    item = t.GetCurrentVideoItem() if t else None
    data = {
        "product": r.GetProductName(),
        "version": r.GetVersionString(),
        "page": r.GetCurrentPage(),
        "project": p.GetName() if p else None,
        "timeline": t.GetName() if t else None,
        "clip": item.GetName() if item else None,
        "tracks": t.GetTrackCount("video") if t else 0,
    }
    return True, "Resolve %s · %s" % (data["version"], data["project"] or "no project"), data


def job_probe(r, a):
    """What this Resolve build can actually do: the rest of HaloCut is built on what comes back."""
    pm = r.GetProjectManager()
    p = pm.GetCurrentProject() if pm else None
    t = p.GetCurrentTimeline() if p else None
    item = t.GetCurrentVideoItem() if t else None
    gal = p.GetGallery() if p and hasattr(p, "GetGallery") else None
    album = gal.GetCurrentStillAlbum() if gal else None
    data = {
        "resolve": names(r),
        "project": names(p),
        "timeline": names(t),
        "item": names(item),
        "gallery": names(gal),
        "album": names(album),
        "hasItem": item is not None,
        "hasGallery": gal is not None,
        "hasAlbum": album is not None,
    }
    return True, "Read what this Resolve build offers", data


JOBS = {"info": job_info, "probe": job_probe}


def main():
    raw = sys.stdin.read() or "{}"
    try:
        req = json.loads(raw)
    except Exception as e:
        out(False, "HaloCut sent something Resolve's bridge couldn't read: %s" % e)
    cmd = req.get("cmd") or "info"
    if cmd not in JOBS:
        out(False, "No such Resolve job: %s" % cmd)
    r = connect()
    try:
        ok, msg, data = JOBS[cmd](r, req.get("args") or {})
    except SystemExit:
        raise
    except Exception as e:
        out(False, "Resolve stopped on %s: %s: %s" % (cmd, type(e).__name__, e))
    out(ok, msg, data)


if __name__ == "__main__":
    main()
