"use client";

import { useState } from "react";
import ECGUploader from "../components/ecg-uploader";
import FileListResults from "../components/file-list-results";
import { Spinner } from "@/components/ui/spinner";
import { getClient } from "@/lib/gradioclient";


// GROUPER FUNCTION — keeps 3 files together
function groupECGFiles(files) {
    const groups = {};

    for (const file of files) {
        const ext = file.name.split(".").pop().toLowerCase();
        const base = file.name.replace(/\.(dat|hea)$/i, "");

        if (!groups[base]) groups[base] = {};

        if (ext === "hea") groups[base].hea = file;
        if (ext === "dat") groups[base].dat = file;
    }

    return groups;
}
export async function predictHeartDisease([hea, dat]) {
    try {
        const client = await getClient();

        console.log("Sending raw File objects:", hea, dat );

        const result = await client.predict("/predict", {
            model_choice: "Heart Disease",
            hea_path: hea,   // raw File object
            dat_path: dat,   // raw File object
            image_paths: []  // empty list
        });

        console.log("Prediction result:", result);
        return result?.data[0] ?? { error: "Empty response" };

    } catch (err) {
        console.error("Predict error:", err);
        return { error: err.message ?? "Unknown prediction error" };
    }
}






export default function Home({ detectionType }) {
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleFileUpload = async (files) => {
        setError(null);
        setLoading(true);

        const grouped = groupECGFiles(files);

        for (const [recordName, group] of Object.entries(grouped)) {

            if (!group.hea || !group.dat ) {
                setError(`Missing files for record ${recordName}. Need .hea + .dat`);
                continue;
            }

            const formData = new FormData();
            formData.append("hea", group.hea);
            formData.append("dat", group.dat);

            try {
               const res = await fetch("http://127.0.0.1:5000/predict/heart", {
    method: "POST",
    body: formData,
});

if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || "Failed to analyze ECG");
}

const data = await res.json();

const normalized = {
    predictions: (data.predicted_classes || []).map((pred) => ({
        predicted_label: pred.class,
        class_name: pred.class_name,
        confidence: pred.confidence,
        probabilities: data.confidence,
        model_name: "PTB-XL CNN + BiLSTM"
    })),

    probabilities: data.confidence || {},
    model_name: "PTB-XL CNN + BiLSTM",
    record: data.record
};

setResults((prev) => [
    ...prev,
    {
        fileName: recordName,
        data: normalized
    }
]);



            } catch (err) {
                setError(err.message);
            }
        }

        setLoading(false);
    };
    console.log(results);
    return (
        <main className="min-h-screen p-4">
            <ECGUploader
                onFileUpload={handleFileUpload}
                isLoading={loading}
                disabled={loading}
            />

            {loading && <Spinner />}

            {error && <p className="text-red-500">{error}</p>}

            {results.length > 0 && (
                <FileListResults results={results} onClear={() => setResults([])} />
            )}
        </main>
    );
}
