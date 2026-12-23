"use client";

import React, { useRef, useState } from "react";
import { Button } from "./ui/button";
import {
    Upload,
    FileIcon,
    X,
    CheckCircle2,
    AlertCircle,
    Loader2
} from "lucide-react";

const ACCEPTED_FORMATS = [".dat", ".hea"];
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export default function ECGUploader({
    onFileUpload,
    isLoading,
    disabled
}) {
    const fileInputRef = useRef(null);

    const [fileGroups, setFileGroups] = useState({});
    const [validationError, setValidationError] = useState(null);

    const isDisabled = disabled || isLoading;

    const getExtension = (filename) => {
        return filename.slice(filename.lastIndexOf(".")).toLowerCase();
    };

    const getBaseName = (filename) => {
        return filename.slice(0, filename.lastIndexOf("."));
    };

    const isCompleteGroup = (files) => {
        return Boolean(files.hea && files.dat);
    };

    const handleFileInputChange = (e) => {
        const files = Array.from(e.target.files);
        const updatedGroups = { ...fileGroups };
        const errors = [];

        for (const file of files) {
            const ext = getExtension(file.name);

            if (!ACCEPTED_FORMATS.includes(ext)) {
                errors.push(`Invalid format: ${file.name}`);
                continue;
            }

            if (file.size > MAX_FILE_SIZE) {
                errors.push(`${file.name} exceeds 50MB`);
                continue;
            }

            const baseName = getBaseName(file.name);
            const fileType = ext.slice(1);

            updatedGroups[baseName] = {
                ...updatedGroups[baseName],
                [fileType]: file
            };
        }

        setFileGroups(updatedGroups);

        setValidationError(
            errors.length > 0 ? errors.join(", ") : null
        );

        // Allow the same file to be selected again
        e.target.value = "";
    };

    const removeGroup = (baseName) => {
        setFileGroups((previous) => {
            const updated = { ...previous };
            delete updated[baseName];
            return updated;
        });

        setValidationError(null);
    };

    const handleUpload = async () => {
        setValidationError(null);

        const groups = Object.values(fileGroups);

        if (groups.length === 0) {
            setValidationError("Select ECG files first.");
            return;
        }

        const incompleteGroups = Object.entries(fileGroups)
            .filter(([_, files]) => !isCompleteGroup(files))
            .map(([name]) => name);

        if (incompleteGroups.length > 0) {
            setValidationError(
                `Missing required files for: ${incompleteGroups.join(", ")}`
            );
            return;
        }

        const allFiles = groups.flatMap((files) => [
            files.hea,
            files.dat
        ]);

        try {
            await onFileUpload(allFiles);
            setFileGroups({});
        } catch (error) {
            setValidationError(
                error.message || "Failed to upload ECG files."
            );
        }
    };

    const totalRecords = Object.keys(fileGroups).length;

    const completeRecords = Object.values(fileGroups)
        .filter(isCompleteGroup).length;

    const allGroupsComplete =
        totalRecords > 0 && completeRecords === totalRecords;

    return (
        <div className="border rounded-lg p-6">

            <input
                type="file"
                multiple
                ref={fileInputRef}
                accept={ACCEPTED_FORMATS.join(",")}
                onChange={handleFileInputChange}
                disabled={isDisabled}
                className="hidden"
            />

            {/* Upload area */}
            <div className="flex flex-col items-center justify-center
                            border-2 border-dashed rounded-lg p-8">

                <Upload className="w-10 h-10 text-gray-400 mb-3" />

                <h3 className="font-semibold text-lg">
                    Upload ECG Records
                </h3>

                <p className="text-sm text-gray-500 text-center mt-1">
                    Select matching .hea and .dat files
                </p>

                <p className="text-xs text-gray-400 mt-1">
                    12-lead ECG · 100 Hz · 10 seconds
                </p>

                <Button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isDisabled}
                    className="mt-4"
                >
                    Browse ECG Files
                </Button>

            </div>

            {/* Validation error */}
            {validationError && (
                <div className="flex items-center gap-2 mt-4
                                p-3 rounded-lg bg-red-500/10
                                text-red-500 text-sm">

                    <AlertCircle className="w-4 h-4 shrink-0" />

                    {validationError}
                </div>
            )}

            {/* ECG record groups */}
            {totalRecords > 0 && (
                <div className="mt-5 space-y-3">

                    <p className="text-sm text-gray-500">
                        {completeRecords} of {totalRecords} records ready
                    </p>

                    {Object.entries(fileGroups).map(
                        ([baseName, files]) => {

                            const complete = isCompleteGroup(files);

                            return (
                                <div
                                    key={baseName}
                                    className="border rounded-lg p-4"
                                >
                                    <div className="flex justify-between
                                                    items-center">

                                        <div className="flex items-center gap-3">

                                            <FileIcon className="w-5 h-5" />

                                            <div>
                                                <p className="font-semibold">
                                                    {baseName}
                                                </p>

                                                <p className="text-xs text-gray-500">
                                                    ECG Record
                                                </p>
                                            </div>

                                        </div>

                                        <div className="flex items-center gap-3">

                                            {complete ? (
                                                <CheckCircle2
                                                    className="w-5 h-5 text-green-500"
                                                />
                                            ) : (
                                                <AlertCircle
                                                    className="w-5 h-5 text-amber-500"
                                                />
                                            )}

                                            <button
                                                type="button"
                                                disabled={isDisabled}
                                                onClick={() => removeGroup(baseName)}
                                                aria-label={`Remove ${baseName}`}
                                            >
                                                <X className="w-5 h-5 text-red-500" />
                                            </button>

                                        </div>

                                    </div>

                                    {/* Required files */}
                                    <div className="mt-3 space-y-2">

                                        {["hea", "dat"].map((type) => (
                                            <div
                                                key={type}
                                                className="flex justify-between
                                                           items-center text-sm"
                                            >
                                                <span>
                                                    {baseName}.{type}
                                                </span>

                                                {files[type] ? (
                                                    <span className="text-green-500">
                                                        Selected
                                                    </span>
                                                ) : (
                                                    <span className="text-amber-500">
                                                        Missing
                                                    </span>
                                                )}

                                            </div>
                                        ))}

                                    </div>
                                </div>
                            );
                        }
                    )}

                    <Button
                        onClick={handleUpload}
                        disabled={isDisabled || !allGroupsComplete}
                        className="w-full mt-4"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Analyzing ECG...
                            </>
                        ) : (
                            <>
                                <Upload className="w-4 h-4 mr-2" />
                                Analyze {totalRecords} Record(s)
                            </>
                        )}
                    </Button>

                </div>
            )}

        </div>
    );
}