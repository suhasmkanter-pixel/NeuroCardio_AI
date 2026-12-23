"use client";

import { useState } from "react";
import { Button } from "./ui/button";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle
} from "./ui/dialog";

import ECGResults from "./ecg-results";

import {
    Download,
    ChevronLeft,
    ChevronRight,
    Trash2,
    Activity
} from "lucide-react";

const ITEMS_PER_PAGE = 6;

export default function FileListResults({ results, onClear }) {

    const [currentPage, setCurrentPage] = useState(1);
    const [selectedFileIndex, setSelectedFileIndex] = useState(null);
    const [downloading, setDownloading] = useState(false);

    const totalPages = Math.max(
        1,
        Math.ceil(results.length / ITEMS_PER_PAGE)
    );

    const activePage = Math.min(currentPage, totalPages);

    const startIndex = (activePage - 1) * ITEMS_PER_PAGE;

    const currentFiles = results.slice(
        startIndex,
        startIndex + ITEMS_PER_PAGE
    );

    const selectedResult =
        selectedFileIndex !== null
            ? results[selectedFileIndex]
            : null;

    const formatScore = (value) => {
        return typeof value === "number"
            ? `${(value * 100).toFixed(2)}%`
            : "N/A";
    };

    const getRecordStatus = (predictions) => {

        if (predictions.length === 0) {
            return {
                label: "Inconclusive",
                color: "text-amber-600"
            };
        }

        const hasAbnormal = predictions.some(
            (pred) => pred.predicted_label !== "NORM"
        );

        const hasNormal = predictions.some(
            (pred) => pred.predicted_label === "NORM"
        );

        if (hasNormal && hasAbnormal) {
            return {
                label: "Mixed Model Predictions",
                color: "text-amber-600"
            };
        }

        if (hasAbnormal) {
            return {
                label: "Abnormal ECG Prediction",
                color: "text-red-600"
            };
        }

        return {
            label: "Normal ECG Prediction",
            color: "text-green-600"
        };
    };

    const downloadAllReports = async () => {

        setDownloading(true);

        try {

            const textBundle = results.map((result) => {

                const predictions =
                    result.data?.predictions || [];

                const probabilities =
                    result.data?.probabilities || {};

                return [
                    `ECG Report: ${result.fileName}`,
                    `================================`,
                    `Model: PTB-XL CNN + BiLSTM`,
                    `Status: ${getRecordStatus(predictions).label}`,
                    ``,

                    `Predicted Diagnostic Classes:`,
                    ``,

                    ...(predictions.length > 0
                        ? predictions.map(
                            (pred, index) =>
                                `${index + 1}. ${pred.class_name} ` +
                                `(${pred.predicted_label}) - ` +
                                `${formatScore(pred.confidence)}`
                        )
                        : ["No class exceeded the prediction threshold."]
                    ),

                    ``,
                    `All Model Scores:`,
                    ``,

                    ...Object.entries(probabilities).map(
                        ([label, score]) =>
                            `${label}: ${formatScore(score)}`
                    ),

                    ``,
                    `Research model. Not a clinically validated diagnosis.`,
                    ``
                ].join("\n");

            }).join("\n---------------------------------------\n\n");

            const blob = new Blob(
                [textBundle],
                { type: "text/plain" }
            );

            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");

            a.href = url;

            a.download =
                `ptbxl_reports_${new Date().toISOString().slice(0, 10)}.txt`;

            a.click();

            setTimeout(() => {
                window.URL.revokeObjectURL(url);
            }, 1000);

        } finally {
            setDownloading(false);
        }
    };

    const handleClear = () => {
        setCurrentPage(1);
        setSelectedFileIndex(null);
        onClear();
    };

    return (
        <div className="space-y-6 mt-6">

            {/* Header */}
            <div className="bg-white dark:bg-slate-800 rounded-lg border p-6">

                <div className="flex flex-col md:flex-row
                                md:items-center md:justify-between gap-4">

                    <div>
                        <h2 className="text-xl font-semibold
                                       text-slate-900 dark:text-white">
                            ECG Analysis Results
                        </h2>

                        <p className="text-sm text-slate-500">
                            {results.length} record(s) analyzed
                        </p>

                        <p className="text-xs text-slate-400 mt-1">
                            PTB-XL · CNN + BiLSTM
                        </p>
                    </div>

                    <div className="flex gap-2">

                        <Button
                            onClick={downloadAllReports}
                            disabled={downloading || !results.length}
                            variant="outline"
                            size="sm"
                        >
                            <Download className="h-4 w-4 mr-2" />

                            {downloading
                                ? "Preparing..."
                                : "Download All"}
                        </Button>

                        <Button
                            onClick={handleClear}
                            variant="outline"
                            size="sm"
                        >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Clear
                        </Button>

                    </div>
                </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2
                            lg:grid-cols-3 gap-4">

                {currentFiles.map((result, index) => {

                    const actualIndex = startIndex + index;

                    const predictions =
                        result.data?.predictions || [];

                    const status = getRecordStatus(predictions);

                    return (
                        <button
                            key={actualIndex}
                            onClick={() =>
                                setSelectedFileIndex(actualIndex)
                            }
                            className="bg-white dark:bg-slate-800
                                       rounded-lg border p-4 text-left
                                       hover:border-blue-500 transition"
                        >

                            <div className="flex items-center gap-2">

                                <Activity className="w-5 h-5 shrink-0" />

                                <p className="font-medium truncate">
                                    {result.fileName}
                                </p>

                            </div>

                            <p className={`text-sm mt-3 font-medium ${status.color}`}>
                                {status.label}
                            </p>

                            <div className="mt-3 space-y-2">

                                {predictions.map((pred) => (

                                    <div
                                        key={pred.predicted_label}
                                        className="flex justify-between
                                                   items-center gap-2 text-xs"
                                    >
                                        <span>
                                            {pred.class_name}
                                        </span>

                                        <span className="font-medium shrink-0">
                                            {formatScore(pred.confidence)}
                                        </span>
                                    </div>

                                ))}

                                {predictions.length === 0 && (
                                    <p className="text-xs text-slate-500">
                                        No class exceeded the threshold.
                                    </p>
                                )}

                            </div>

                            <p className="text-xs text-slate-400 mt-4">
                                Click to view full analysis
                            </p>

                        </button>
                    );
                })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (

                <div className="flex items-center justify-center gap-2">

                    <Button
                        onClick={() =>
                            setCurrentPage(Math.max(1, activePage - 1))
                        }
                        disabled={activePage === 1}
                        variant="outline"
                        size="sm"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>

                    <span className="text-sm text-slate-500">
                        Page {activePage} of {totalPages}
                    </span>

                    <Button
                        onClick={() =>
                            setCurrentPage(
                                Math.min(totalPages, activePage + 1)
                            )
                        }
                        disabled={activePage === totalPages}
                        variant="outline"
                        size="sm"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>

                </div>
            )}

            {/* Details Dialog */}
            {selectedResult && (

                <Dialog
                    open={true}
                    onOpenChange={(open) => {
                        if (!open) setSelectedFileIndex(null);
                    }}
                >

                    <DialogContent className="max-w-3xl
                                              max-h-[90vh] overflow-y-auto">

                        <DialogHeader>
                            <DialogTitle>
                                {selectedResult.fileName}
                            </DialogTitle>
                        </DialogHeader>

                        <ECGResults
                            data={selectedResult.data}
                            fileName={selectedResult.fileName}
                        />

                    </DialogContent>

                </Dialog>
            )}

        </div>
    );
}