from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import numpy as np
import tensorflow as tf
import os
import wfdb
from scipy.signal import butter, filtfilt
import tempfile

# ===============================================
# BRAIN TUMOR CONFIG
# ===============================================
brain_tumor_labels = ['glomia', 'meningioma', 'notumor', 'pituitary']
IMAGE_SIZE = 128
BRAIN_MODEL_PATH = "vgg224_newone.keras"


# ===============================================
# HEART ECG CONFIG
# ===============================================
HEART_MODEL_PATH = "./ecg_model/best_ecg_bilstm.keras"
WINDOW_SIZE = 300
CHANNEL = 0
BANDPASS = (0.5, 40.0)
AAMI_CLASSES = ['N', 'S', 'V', 'F', 'Q']

AAMI_FULL = {
    "N": "Normal",
    "S": "Supraventricular",
    "V": "Ventricular",
    "F": "Fusion",
    "Q": "Unknown"
}


# ===============================================
# FLASK INIT
# ===============================================
app = Flask(__name__)
CORS(app)


# ===============================================
# LOAD MODELS
# ===============================================
brain_model = tf.keras.models.load_model(
    BRAIN_MODEL_PATH,
    compile=False
)


print("Loaded Brain Tumor Model:", BRAIN_MODEL_PATH)

heart_model = tf.keras.models.load_model(
    HEART_MODEL_PATH,
    compile=False
)

normalization = np.load("./ecg_model/ecg_normalization.npz")

ECG_MEAN = normalization["mean"]
ECG_STD = normalization["std"]
ECG_CLASSES = normalization["classes"].tolist()

ECG_FULL = {
    "NORM": "Normal ECG",
    "MI": "Myocardial Infarction",
    "STTC": "ST/T-wave Changes",
    "CD": "Conduction Disturbance",
    "HYP": "Hypertrophy"
}
print("Loaded PTB-XL Heart Model:", HEART_MODEL_PATH)


# ===============================================
# HEART HELPERS
# ===============================================
def butter_bandpass_filter(sig, fs, lowcut=0.5, highcut=40.0, order=4):
    nyq = fs * 0.5
    low = lowcut / nyq
    high = highcut / nyq
    b, a = butter(order, [low, high], btype="band")
    return filtfilt(b, a, sig)


def extract_single_beat(base_path):
    record = wfdb.rdrecord(base_path)
    ann = wfdb.rdann(base_path, 'atr')

    sig = record.p_signal[:, CHANNEL].astype(np.float32)
    fs = record.fs
    samples = ann.sample

    if len(samples) == 0:
        raise ValueError("No R-peaks found in annotation.")

    sig = butter_bandpass_filter(sig, fs, BANDPASS[0], BANDPASS[1]).astype(np.float32)

    rr_prev = np.zeros(len(samples), dtype=np.float32)
    rr_next = np.zeros(len(samples), dtype=np.float32)

    if len(samples) > 1:
        rr_prev[1:] = (samples[1:] - samples[:-1]) / fs
        rr_prev[0] = rr_prev[1]
        rr_next[:-1] = (samples[1:] - samples[:-1]) / fs
        rr_next[-1] = rr_next[-2]
    else:
        rr_prev[:] = rr_next[:] = 0.8

    half = WINDOW_SIZE // 2

    for idx, rrp, rrn in zip(samples, rr_prev, rr_next):
        start = idx - half
        end = idx + half

        if start >= 0 and end < len(sig):
            beat = sig[start:end]
            beat = (beat - beat.mean()) / (beat.std() + 1e-6)

            beat = np.expand_dims(beat, axis=(0, -1))
            aux = np.array([[rrp, rrn]], dtype=np.float32)
            return beat, aux

    raise ValueError("No valid beat window (too close to edges).")


# ===========================================================
# ENDPOINT: BRAIN TUMOR PREDICTION
# ===========================================================
@app.route("/predict/brain", methods=["POST"])
def predict_brain():
    if "images" not in request.files:
        return jsonify({"message": "No images uploaded"}), 400

    image_files = request.files.getlist("images")
    results = []
    print(image_files)

    for image_file in image_files:
        img = Image.open(image_file.stream).convert("RGB")
        img = img.resize((IMAGE_SIZE, IMAGE_SIZE))
        img_array = np.array(img) / 255.0
        img_array_exp = np.expand_dims(img_array, axis=0)

        predictions = brain_model.predict(img_array_exp)
        predicted_class_index = int(np.argmax(predictions[0]))
        confidence = float(np.max(predictions[0]))
        predicted_label = brain_tumor_labels[predicted_class_index]

        probabilities = {
            brain_tumor_labels[i]: float(predictions[0][i])
            for i in range(len(predictions[0]))
        }

        results.append({
            "filename": image_file.filename,
            "result": "Negative" if predicted_label == "notumor" else f"{predicted_label} Positive",
            "disease": predicted_label,
            "confidence": confidence,
            "probabilities": probabilities,
            "model_name": brain_model.name,
            "image_pixels": img_array.tolist()
        })

    return jsonify({"predictions": results}), 200



# @app.route("/predict/heart", methods=["POST"])
# def predict_heart():

#     hea = request.files.get("hea")
#     dat = request.files.get("dat")
#     atr = request.files.get("atr")

#     if not hea or not dat or not atr:
#         return jsonify({"error": "Upload .hea + .dat + .atr files"}), 400

#     base_name = hea.filename.replace(".hea", "")

#     upload_dir = "./temp"
#     os.makedirs(upload_dir, exist_ok=True)

#     hea.save(os.path.join(upload_dir, base_name + ".hea"))
#     dat.save(os.path.join(upload_dir, base_name + ".dat"))
#     atr.save(os.path.join(upload_dir, base_name + ".atr"))

#     base_path = os.path.join(upload_dir, base_name)

#     try:
#         X_seq, X_aux = extract_single_beat(base_path)
#     except Exception as e:
#         return jsonify({"error": str(e)}), 400

#     pred = heart_model.predict({"ecg_seq": X_seq, "rr_aux": X_aux})[0]

#     predicted_index = int(np.argmax(pred))
#     predicted_class = AAMI_CLASSES[predicted_index]

#     scores = {AAMI_CLASSES[i]: float(pred[i]) for i in range(len(pred))}

#     return jsonify({
#         "record": base_name,
#         "predicted_class": predicted_class,
#         "class_name": AAMI_FULL[predicted_class],
#         "confidence": scores
#     })

# ===========================================================
# ENDPOINT: HEART DISEASE (MIT-BIH ARRHYTHMIA)
# ===========================================================
@app.route("/predict/heart", methods=["POST"])
def predict_heart():
    print("Hello world Boy")
    hea = request.files.get("hea")
    dat = request.files.get("dat")

    if not hea or not dat:
        return jsonify({
            "error": "Upload .hea and .dat files"
        }), 400 

    try:
        with tempfile.TemporaryDirectory() as upload_dir:

            base_name = os.path.splitext(
                os.path.basename(hea.filename)
            )[0]

            base_path = os.path.join(
                upload_dir, base_name
            )

            hea.save(base_path + ".hea")
            dat.save(base_path + ".dat")

            # Read ECG signal
            signal, metadata = wfdb.rdsamp(base_path)

            # Validate sampling frequency
            if metadata["fs"] != 100:
                return jsonify({
                    "error": "ECG must have 100 Hz sampling rate"
                }), 400

            # Validate input shape
            if signal.shape != (1000, 12):
                return jsonify({
                    "error": "Expected ECG shape (1000, 12)",
                    "received": list(signal.shape)
                }), 400

            # Validate lead order
            expected_leads = [
                "I", "II", "III", "AVR", "AVL", "AVF",
                "V1", "V2", "V3", "V4", "V5", "V6"
            ]

            actual_leads = [
                name.upper()
                for name in metadata["sig_name"]
            ]

            if actual_leads != expected_leads:
                return jsonify({
                    "error": "Unexpected ECG lead order"
                }), 400

            # Preprocessing
            signal = signal.astype(np.float32)
            signal = np.nan_to_num(signal)

            signal = np.expand_dims(signal, axis=0)

            signal = (signal - ECG_MEAN) / ECG_STD

            # Prediction
            pred = heart_model.predict(
                signal, verbose=0
            )[0]

            scores = {
                label: float(prob)
                for label, prob in zip(ECG_CLASSES, pred)
            }

            predicted_classes = [
                {
                    "class": label,
                    "class_name": ECG_FULL[label],
                    "confidence": float(prob)
                }
                for label, prob in zip(ECG_CLASSES, pred)
                if prob >= 0.5
            ]

            return jsonify({
                "record": base_name,
                "predicted_classes": predicted_classes,
                "confidence": scores
            })

    except Exception:
        app.logger.exception("ECG prediction failed")

        return jsonify({
            "error": "Unable to process ECG recording"
        }), 400
# ===========================================================
@app.route("/")
def home():
    return "Unified API Running (Brain Tumor + Heart Arrhythmia)"


# ===========================================================
if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
