"""Decode a short 16 kHz mono WAV from stdin, without writing data to disk."""
import sys, wave, io
from pathlib import Path
root = Path(__file__).resolve().parent
sys.path.insert(0, str(root / "vendor"))
import numpy as np
import sherpa_onnx as s
with wave.open(io.BytesIO(sys.stdin.buffer.read(450001))) as f:
    if (f.getnchannels(), f.getsampwidth(), f.getframerate()) != (1,2,16000) or not 1600 <= f.getnframes() <= 224000:
        sys.exit(2)
    data = np.frombuffer(f.readframes(f.getnframes()), dtype="<i2").astype(np.float32)/32768
if data.size and np.max(np.abs(data)) > .001:
    engine = s.OfflineRecognizer.from_paraformer(str(root / "model/model.int8.onnx"), str(root / "model/tokens.txt"), num_threads=2)
    stream = engine.create_stream()
    stream.accept_waveform(16000, data)
    engine.decode_stream(stream)
    sys.stdout.buffer.write(stream.result.text.strip().encode("utf8"))
