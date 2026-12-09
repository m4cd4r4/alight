"""Recognise the chords in an audio file, locally.

    python recognise.py <audio file> [chord_dict]      (chord_dict defaults to full)

Prints one JSON object on stdout, in the shape the ChordMini container returns:
    { "success": true, "chords": [{ "start", "end", "chord", "confidence" }], ... }
Everything else (model logs, library warnings) goes to stderr, so stdout stays parseable.
The model is Chord-CNN-LSTM (MIT, Music X Lab); it lives in ./model.
"""

import contextlib
import json
import os
import sys
import tempfile
import time
import warnings

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(HERE, "model")


def parse_lab(path):
    chords = []
    with open(path, "r") as f:
        for line in f:
            parts = line.strip().split("\t")
            if len(parts) >= 3:
                chords.append(
                    {"start": float(parts[0]), "end": float(parts[1]), "chord": parts[2], "confidence": 1.0}
                )
    return chords


SUPPORTED_DICTS = ("full", "ismir2017", "submission", "extended")


def recognise(audio_path, chord_dict="full"):
    started = time.time()
    # The ChordMini service falls back to its first supported dictionary ("full")
    # when asked for one the model lacks (the helper sends "large_voca"); match it.
    if chord_dict not in SUPPORTED_DICTS:
        chord_dict = "full"
    warnings.filterwarnings("ignore")
    sys.path.insert(0, MODEL_DIR)
    os.chdir(MODEL_DIR)  # the model loads its weights and chord lists by relative path
    # chord_recognition prints progress to stdout; keep stdout for the JSON only.
    with contextlib.redirect_stdout(sys.stderr):
        from chord_recognition import chord_recognition

        lab = tempfile.NamedTemporaryFile(delete=False, suffix=".lab")
        lab.close()
        try:
            ok = chord_recognition(audio_path, lab.name, chord_dict)
            chords = parse_lab(lab.name) if ok else []
        finally:
            os.unlink(lab.name)
    if not ok:
        return {"success": False, "error": "Chord recognition failed. See stderr.", "chord_dict": chord_dict}
    return {
        "success": True,
        "chords": chords,
        "total_chords": len(chords),
        "duration": chords[-1]["end"] if chords else 0.0,
        "model_used": "chord-cnn-lstm",
        "model_name": "Chord-CNN-LSTM",
        "chord_dict": chord_dict,
        "processing_time": time.time() - started,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    audio = os.path.abspath(sys.argv[1])
    result = recognise(audio, sys.argv[2] if len(sys.argv) > 2 else "full")
    print(json.dumps(result))
    sys.exit(0 if result["success"] else 1)
