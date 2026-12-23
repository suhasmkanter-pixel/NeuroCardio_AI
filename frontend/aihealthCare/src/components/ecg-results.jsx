"use client";

export default function ECGResults({ data, fileName }) {
    // Extract the only prediction object that exists
    const pred = data?.predictions?.[0] || {};

    const predictedLabel = pred.predicted_label || "Unknown";
    const className = pred.class_name || "Unknown";
    const confidence = pred.confidence || 0;
    const probabilities = pred.probabilities || {};

    console.log(pred, "ECGResults component data");

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                ECG Classification Result
            </h2>

            <p className="text-lg">
                <span className="font-bold">Predicted Class: </span>
                <span className="text-blue-600 dark:text-blue-400">
                    {predictedLabel} – {className}
                </span>
            </p>

            <p className="text-lg">
                <span className="font-bold">Confidence: </span>
                {(confidence * 100).toFixed(2)}%
            </p>

            <div className="space-y-2">
                <h3 className="font-semibold">Confidence Breakdown</h3>

                {Object.entries(probabilities).map(([label, score]) => (
                    <div key={label} className="flex justify-between border-b py-1">
                        <span>{label}</span>
                        <span>{(score * 100).toFixed(2)}%</span>
                    </div>
                ))}
            </div>
        </div>
    );
}
